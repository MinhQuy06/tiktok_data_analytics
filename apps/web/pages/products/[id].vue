<script setup lang="ts">
import type { ProductDetail } from '@tiktok-intel/shared';
import { ArrowLeft, ExternalLink, TrendingUp } from 'lucide-vue-next';

const route = useRoute();
const { request } = useApi();

const productId = computed(() => String(route.params.id || ''));

const { data: detail, error, pending } = await useAsyncData(
  () => `product-${productId.value}`,
  () => request<ProductDetail>(`/api/products/${encodeURIComponent(productId.value)}`),
);

const historyPoints = computed(() => detail.value?.history.slice(-14) ?? []);
const hoveredIndex = ref<number | null>(null);

const chartW = 720;
const chartH = 220;
const padLeft = 64;
const padRight = 20;
const padTop = 20;
const padBottom = 32;

const maxRev = computed(() => Math.max(...historyPoints.value.map((p) => p.revenueEstimateVnd), 1));

const svgPoints = computed(() => {
  const pts = historyPoints.value;
  if (!pts.length) return [];
  const innerW = chartW - padLeft - padRight;
  const innerH = chartH - padTop - padBottom;
  return pts.map((p, idx) => {
    const x = pts.length === 1 ? padLeft + innerW / 2 : padLeft + (idx / (pts.length - 1)) * innerW;
    const y = padTop + innerH - (p.revenueEstimateVnd / maxRev.value) * innerH;
    return { ...p, x, y };
  });
});

const polylineAttr = computed(() => svgPoints.value.map((p) => `${p.x},${p.y}`).join(' '));

const areaPathAttr = computed(() => {
  const pts = svgPoints.value;
  if (!pts.length) return '';
  const baseY = chartH - padBottom;
  const first = pts[0]!;
  const last = pts[pts.length - 1]!;
  const line = pts.map((p) => `L ${p.x} ${p.y}`).join(' ');
  return `M ${first.x} ${baseY} ${line} L ${last.x} ${baseY} Z`;
});

const growthPct = computed(() => {
  const pts = historyPoints.value;
  if (pts.length < 2) return null;
  const first = pts[0]!.revenueEstimateVnd;
  const last = pts[pts.length - 1]!.revenueEstimateVnd;
  if (!first) return null;
  return Number((((last - first) / first) * 100).toFixed(1));
});

const activePoint = computed(() => {
  const pts = historyPoints.value;
  if (!pts.length) return null;
  if (hoveredIndex.value !== null && pts[hoveredIndex.value]) {
    return pts[hoveredIndex.value];
  }
  return pts[pts.length - 1];
});

function formatAxisVnd(value: number): string {
  if (value >= 1_000_000_000) return `${(value / 1_000_000_000).toFixed(1)}tỷ`;
  if (value >= 1_000_000) return `${Math.round(value / 1_000_000)}tr`;
  if (value >= 1_000) return `${Math.round(value / 1_000)}k`;
  return String(Math.round(value));
}
</script>

<template>
  <div class="space-y-6">
    <NuxtLink
      to="/products"
      class="inline-flex items-center gap-1.5 text-sm font-medium text-[#4e5955] hover:text-[#111715]"
    >
      <ArrowLeft class="h-4 w-4" />
      <span>Quay lại bảng Săn sản phẩm win</span>
    </NuxtLink>

    <div v-if="error" class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      {{ error.message }}
    </div>

    <div v-else-if="pending" class="rounded-xl border border-[#e1e4de] bg-white p-6 space-y-4">
      <div class="h-8 w-2/3 rounded bg-[#eceee9] animate-pulse" />
      <div class="h-48 rounded bg-[#eceee9] animate-pulse" />
    </div>

    <template v-else-if="detail">
      <!-- Summary Strip -->
      <section class="rounded-xl border border-[#e1e4de] bg-white">
        <div class="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between border-b border-[#e1e4de]">
          <div>
            <h1 class="text-2xl font-bold tracking-tight text-[#111715]">{{ detail.product.name }}</h1>
            <p class="mt-1 text-sm text-[#4e5955]">
              Shop: <strong class="text-[#111715]">{{ detail.product.shopName }}</strong> ·
              {{ detail.product.categoryName }}
            </p>
          </div>
          <div class="text-left sm:text-right">
            <div class="flex items-center gap-2 sm:justify-end">
              <span class="num-tabular text-2xl font-bold text-[#0d7a6f]">
                {{ formatVnd(detail.product.revenueEstimateVnd) }}
              </span>
              <span
                v-if="growthPct !== null"
                class="num-tabular inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-medium"
                :class="growthPct >= 0 ? 'bg-[#e6f4f2] text-[#0d7a6f]' : 'bg-rose-50 text-rose-700'"
              >
                <TrendingUp class="h-3 w-3" />
                <span>{{ growthPct >= 0 ? '+' : '' }}{{ growthPct }}%</span>
              </span>
            </div>
            <div class="mt-0.5 text-xs text-[#4e5955]">
              Doanh thu ước tính · Cập nhật {{ formatDateTimeVi(detail.product.estimate.updatedAt) }}
            </div>
          </div>
        </div>

        <div class="grid grid-cols-2 divide-y divide-[#e1e4de] sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
          <div class="p-4 sm:px-6">
            <div class="text-xs text-[#4e5955]">Giá niêm yết</div>
            <div class="num-tabular mt-1 text-base font-semibold text-[#111715]">
              {{ formatVnd(detail.product.priceVnd) }}
            </div>
          </div>
          <div class="p-4 sm:px-6">
            <div class="text-xs text-[#4e5955]">Hoa hồng affiliate</div>
            <div class="num-tabular mt-1 text-base font-semibold text-[#0d7a6f]">
              {{ Math.round(detail.product.commissionRate * 100) }}%
            </div>
          </div>
          <div class="p-4 sm:px-6">
            <div class="text-xs text-[#4e5955]">Lượt bán (ước tính)</div>
            <div class="num-tabular mt-1 text-base font-semibold text-[#111715]">
              {{ detail.product.salesCount.toLocaleString('vi-VN') }}
            </div>
          </div>
          <div class="p-4 sm:px-6">
            <div class="text-xs text-[#4e5955]">Chuỗi snapshot</div>
            <div class="num-tabular mt-1 text-base font-semibold text-[#111715]">
              {{ detail.history.length }} ngày
            </div>
          </div>
        </div>
      </section>

      <!-- Geometric SVG Trend Chart -->
      <section class="rounded-xl border border-[#e1e4de] bg-white p-6">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-semibold text-[#111715]">Biến động doanh thu ước tính theo ngày</h2>
            <p class="text-xs text-[#4e5955]">Di chuột vào từng điểm dữ liệu để xem chi tiết ngày</p>
          </div>
          <div v-if="activePoint" class="rounded-lg border border-[#e1e4de] bg-[#f8f9f7] px-3 py-1.5 text-xs">
            <span class="num-tabular font-medium text-[#111715]">{{ activePoint.recordedDate }}</span>
            <span class="mx-2 text-[#76817d]">|</span>
            <span class="num-tabular font-semibold text-[#0d7a6f]">
              {{ formatVnd(activePoint.revenueEstimateVnd) }}
            </span>
            <span class="mx-2 text-[#76817d]">|</span>
            <span class="num-tabular text-[#4e5955]">
              {{ activePoint.salesCount.toLocaleString('vi-VN') }} đơn
            </span>
          </div>
        </div>

        <div class="mt-4 w-full overflow-x-auto">
          <svg
            :viewBox="`0 0 ${chartW} ${chartH}`"
            class="w-full min-w-[520px] h-56 select-none"
            role="img"
            aria-label="Biểu đồ doanh thu sản phẩm theo ngày"
          >
            <!-- Horizontal gridlines -->
            <g v-for="step in [0, 0.25, 0.5, 0.75, 1]" :key="step">
              <line
                :x1="padLeft"
                :x2="chartW - padRight"
                :y1="padTop + (chartH - padTop - padBottom) * (1 - step)"
                :y2="padTop + (chartH - padTop - padBottom) * (1 - step)"
                stroke="#eceee9"
                stroke-dasharray="3 3"
              />
              <text
                :x="padLeft - 8"
                :y="padTop + (chartH - padTop - padBottom) * (1 - step) + 4"
                text-anchor="end"
                class="fill-[#76817d] text-[10px] num-tabular"
              >
                {{ formatAxisVnd(maxRev * step) }}
              </text>
            </g>

            <!-- Area & Trend Line -->
            <path v-if="areaPathAttr" :d="areaPathAttr" fill="#0d7a6f" fill-opacity="0.1" />
            <polyline
              v-if="polylineAttr"
              :points="polylineAttr"
              fill="none"
              stroke="#0d7a6f"
              stroke-width="2.5"
              stroke-linecap="round"
              stroke-linejoin="round"
            />

            <!-- Data Nodes & X-Axis Labels -->
            <g v-for="(pt, idx) in svgPoints" :key="pt.recordedDate">
              <circle
                :cx="pt.x"
                :cy="pt.y"
                :r="hoveredIndex === idx ? 6 : 4"
                fill="#ffffff"
                stroke="#0d7a6f"
                stroke-width="2.5"
                class="cursor-pointer transition-all"
                @mouseenter="hoveredIndex = idx"
                @mouseleave="hoveredIndex = null"
              />
              <text
                :x="pt.x"
                :y="chartH - 10"
                text-anchor="middle"
                class="fill-[#525c58] text-[10px] num-tabular"
              >
                {{ pt.recordedDate.slice(5) }}
              </text>
            </g>
          </svg>
        </div>
      </section>

      <!-- Top KOCs Selling Product -->
      <section class="rounded-xl border border-[#e1e4de] bg-white overflow-hidden">
        <div class="px-6 py-4 border-b border-[#e1e4de]">
          <h2 class="text-base font-semibold text-[#111715]">KOC tiêu biểu đang bán sản phẩm này</h2>
        </div>

        <div v-if="!detail.topKocs.length" class="p-6 text-sm text-[#4e5955]">
          Chưa ghi nhận KOC gắn giỏ hàng cho sản phẩm này trong dữ liệu snapshot.
        </div>

        <div v-else class="divide-y divide-[#eceee9]">
          <div
            v-for="koc in detail.topKocs"
            :key="koc.username"
            class="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 text-sm hover:bg-[#f8faf9]"
          >
            <div>
              <div class="font-medium text-[#111715]">{{ koc.displayName }}</div>
              <div class="num-tabular text-xs text-[#76817d]">
                {{ formatCompactNumber(koc.followers) }} followers
              </div>
            </div>
            <div class="flex items-center gap-5">
              <div class="text-right">
                <div class="num-tabular font-semibold text-[#111715]">
                  {{ formatVnd(koc.estimatedRevenueVnd) }}
                </div>
                <div class="text-[11px] text-[#76817d]">Ước tính đóng góp</div>
              </div>
              <NuxtLink
                :to="`/koc/${koc.username}`"
                class="inline-flex items-center gap-1 rounded-md border border-[#d6dbd6] bg-white px-3 py-1.5 text-xs font-medium text-[#0d7a6f] hover:bg-[#e6f4f2]"
              >
                <span>Media Kit</span>
                <ExternalLink class="h-3 w-3" />
              </NuxtLink>
            </div>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
