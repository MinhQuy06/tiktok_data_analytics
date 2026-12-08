<script setup lang="ts">
import type { KocMediaKitPublic, NormalizedProduct } from '@tiktok-intel/shared';
import { ArrowRight, ArrowUpRight, BadgeCheck, Lock, Search, TrendingUp } from 'lucide-vue-next';

const { request } = useApi();
const router = useRouter();
const kocSearch = ref('');

const { data: topProducts, pending: productsPending } = await useAsyncData('home-top-products', () =>
  request<{ recordedDate: string | null; items: NormalizedProduct[] }>('/api/products?sort=revenue&limit=8').catch(
    () => ({ recordedDate: null, items: [] }),
  ),
);

const { data: verifiedKit } = await useAsyncData('home-kit-verified', () =>
  request<KocMediaKitPublic>('/api/media-kits/linhbeauty.vn').catch(() => null),
);

const { data: unverifiedKit } = await useAsyncData('home-kit-unverified', () =>
  request<KocMediaKitPublic>('/api/media-kits/minhgiadung').catch(() => null),
);

const totalEstimatedRevenue = computed(() =>
  (topProducts.value?.items ?? []).reduce((sum, item) => sum + item.revenueEstimateVnd, 0),
);

const totalEstimatedSales = computed(() =>
  (topProducts.value?.items ?? []).reduce((sum, item) => sum + item.salesCount, 0),
);

const maxProductRevenue = computed(() =>
  Math.max(...(topProducts.value?.items ?? []).map((p) => p.revenueEstimateVnd), 1),
);

function goToKocSearch() {
  const q = kocSearch.value.trim().replace(/^@+/, '');
  if (!q) return;
  router.push(`/koc?q=${encodeURIComponent(q)}`);
}
</script>

<template>
  <div class="space-y-6">
    <!-- Top Workspace Header + Summary Strip -->
    <section class="rounded-xl border border-[#e1e4de] bg-white">
      <div class="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between border-b border-[#e1e4de]">
        <div>
          <h1 class="text-xl font-bold tracking-tight text-[#111715]">
            Bàn làm việc TikTok Shop Intelligence
          </h1>
          <p class="mt-0.5 text-sm text-[#4e5955]">
            Theo dõi sản phẩm win từ snapshot D1 hằng ngày và thẩm định doanh thu KOC.
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-2.5">
          <NuxtLink
            to="/products"
            class="inline-flex items-center gap-1.5 rounded-lg bg-[#0d7a6f] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#0a635a] transition-colors"
          >
            <TrendingUp class="h-4 w-4" />
            <span>Mở bảng sản phẩm</span>
          </NuxtLink>
          <NuxtLink
            to="/koc"
            class="inline-flex items-center gap-1.5 rounded-lg border border-[#d6dbd6] bg-white px-3.5 py-2 text-sm font-medium text-[#111715] hover:bg-[#f4f5f2] transition-colors"
          >
            <Search class="h-4 w-4 text-[#0d7a6f]" />
            <span>Soi KOC</span>
          </NuxtLink>
        </div>
      </div>

      <div class="grid grid-cols-2 divide-y divide-[#e1e4de] sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Sản phẩm theo dõi</div>
          <div class="num-tabular mt-1 text-xl font-semibold text-[#111715]">
            {{ topProducts?.items?.length ?? 0 }}
          </div>
        </div>
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Tổng doanh thu nhóm Top (ước tính)</div>
          <div class="num-tabular mt-1 text-xl font-semibold text-[#0d7a6f]">
            {{ formatVnd(totalEstimatedRevenue) }}
          </div>
        </div>
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Tổng lượt bán nhóm Top</div>
          <div class="num-tabular mt-1 text-xl font-semibold text-[#111715]">
            {{ totalEstimatedSales.toLocaleString('vi-VN') }}
          </div>
        </div>
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Snapshot D1 gần nhất</div>
          <div class="num-tabular mt-1 text-xl font-semibold text-[#111715]">
            {{ topProducts?.recordedDate ?? 'Chưa nạp' }}
          </div>
        </div>
      </div>
    </section>

    <!-- Main 12-Col Analytical Split -->
    <div class="grid gap-6 lg:grid-cols-12 items-start">
      <!-- Left 8 Cols: Live Top Products Leaderboard -->
      <section class="lg:col-span-8 rounded-xl border border-[#e1e4de] bg-white overflow-hidden">
        <div class="flex items-center justify-between px-5 py-4 border-b border-[#e1e4de]">
          <div>
            <h2 class="text-base font-semibold text-[#111715]">Top sản phẩm win hôm nay</h2>
            <p class="text-xs text-[#4e5955]">Xếp hạng theo doanh thu ước tính từ Cloudflare D1</p>
          </div>
          <NuxtLink
            to="/products"
            class="inline-flex items-center gap-1 text-xs font-medium text-[#0d7a6f] hover:underline"
          >
            <span>Xem toàn bộ</span>
            <ArrowRight class="h-3.5 w-3.5" />
          </NuxtLink>
        </div>

        <div v-if="productsPending" class="p-5 space-y-3">
          <div v-for="i in 4" :key="i" class="h-12 rounded-lg bg-[#eceee9] animate-pulse" />
        </div>

        <div v-else-if="!topProducts?.items?.length" class="p-8 text-center space-y-3">
          <p class="text-sm text-[#4e5955]">
            Database D1 local chưa có snapshot sản phẩm nào.
          </p>
          <p class="text-xs text-[#76817d]">
            Chạy <code class="rounded bg-[#eceee9] px-1.5 py-0.5 text-[#111715]">pnpm db:migrate:local</code> và
            <code class="rounded bg-[#eceee9] px-1.5 py-0.5 text-[#111715]">pnpm db:seed:local</code> rồi tải lại trang.
          </p>
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full border-collapse text-left text-sm">
            <thead>
              <tr class="border-b border-[#e1e4de] bg-[#f8f9f7] text-[11px] font-medium uppercase tracking-wide text-[#525c58]">
                <th class="px-4 py-2.5 w-10">#</th>
                <th class="px-4 py-2.5">Sản phẩm / Shop</th>
                <th class="px-4 py-2.5 text-right">Hoa hồng</th>
                <th class="px-4 py-2.5 text-right">Lượt bán</th>
                <th class="px-4 py-2.5 text-right">Doanh thu (ước tính)</th>
                <th class="px-4 py-2.5 w-10"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-[#eceee9]">
              <tr
                v-for="(item, index) in topProducts.items"
                :key="item.productId"
                class="group hover:bg-[#f8faf9] transition-colors cursor-pointer"
                @click="router.push(`/products/${item.productId}`)"
              >
                <td class="num-tabular px-4 py-3 text-xs font-semibold text-[#76817d]">
                  {{ String(index + 1).padStart(2, '0') }}
                </td>
                <td class="px-4 py-3">
                  <div class="font-medium text-[#111715] group-hover:text-[#0d7a6f] transition-colors">
                    {{ item.name }}
                  </div>
                  <div class="mt-0.5 flex items-center gap-2 text-xs text-[#76817d]">
                    <span>{{ item.shopName }}</span>
                    <span>·</span>
                    <span>{{ item.categoryName }}</span>
                  </div>
                </td>
                <td class="num-tabular px-4 py-3 text-right">
                  <span class="rounded bg-[#e6f4f2] px-1.5 py-0.5 text-xs font-medium text-[#0d7a6f]">
                    {{ Math.round(item.commissionRate * 100) }}%
                  </span>
                </td>
                <td class="num-tabular px-4 py-3 text-right text-[#111715]">
                  {{ item.salesCount.toLocaleString('vi-VN') }}
                </td>
                <td class="px-4 py-3 text-right">
                  <div class="num-tabular font-semibold text-[#111715]">
                    {{ formatVnd(item.revenueEstimateVnd) }}
                  </div>
                  <div class="mt-1 ml-auto h-1 w-24 rounded-full bg-[#eceee9] overflow-hidden">
                    <div
                      class="h-full rounded-full bg-[#0d7a6f]"
                      :style="{ width: `${Math.round((item.revenueEstimateVnd / maxProductRevenue) * 100)}%` }"
                    />
                  </div>
                </td>
                <td class="px-3 py-3 text-right text-[#76817d] group-hover:text-[#0d7a6f]">
                  <ArrowUpRight class="h-4 w-4 inline" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <!-- Right 4 Cols: Quick KOC Lookup + Privacy Model Comparison -->
      <div class="lg:col-span-4 space-y-5">
        <section class="rounded-xl border border-[#e1e4de] bg-white p-5 space-y-3">
          <h2 class="text-base font-semibold text-[#111715]">Tra nhanh hồ sơ KOC</h2>
          <p class="text-xs text-[#4e5955]">
            Kiểm tra chỉ số affiliate và trạng thái cache 3 lớp (Cache → D1 → Provider).
          </p>
          <form class="flex gap-2" @submit.prevent="goToKocSearch">
            <input
              v-model="kocSearch"
              type="text"
              placeholder="@linhbeauty.vn"
              class="min-w-0 flex-1 rounded-lg border border-[#d6dbd6] bg-[#f8f9f7] px-3 py-2 text-sm text-[#111715] focus:border-[#0d7a6f] focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              class="rounded-lg bg-[#111715] px-3.5 py-2 text-sm font-medium text-white hover:bg-[#0d7a6f] transition-colors"
            >
              Soi
            </button>
          </form>
        </section>

        <section class="rounded-xl border border-[#e1e4de] bg-white overflow-hidden">
          <div class="px-5 py-3.5 border-b border-[#e1e4de]">
            <h2 class="text-sm font-semibold text-[#111715]">Media Kit & Quy tắc riêng tư</h2>
          </div>

          <div class="divide-y divide-[#eceee9]">
            <NuxtLink
              v-if="verifiedKit"
              :to="`/koc/${verifiedKit.username}`"
              class="block p-4 hover:bg-[#f8faf9] transition-colors"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="font-medium text-sm text-[#111715]">{{ verifiedKit.displayName }}</div>
                <span class="inline-flex items-center gap-1 rounded-full bg-[#e6f4f2] px-2 py-0.5 text-[11px] font-medium text-[#0d7a6f]">
                  <BadgeCheck class="h-3 w-3" />
                  <span>Đã xác minh</span>
                </span>
              </div>
              <div class="mt-1 flex items-center justify-between text-xs text-[#4e5955]">
                <span class="num-tabular">@{{ verifiedKit.username }} · {{ formatCompactNumber(verifiedKit.followers) }}</span>
                <span class="num-tabular font-semibold text-[#0d7a6f]">
                  {{ verifiedKit.estimatedMonthlyRevenueVnd ? formatVnd(verifiedKit.estimatedMonthlyRevenueVnd) : '—' }}
                </span>
              </div>
            </NuxtLink>

            <NuxtLink
              v-if="unverifiedKit"
              :to="`/koc/${unverifiedKit.username}`"
              class="block p-4 hover:bg-[#f8faf9] transition-colors"
            >
              <div class="flex items-center justify-between gap-2">
                <div class="font-medium text-sm text-[#111715]">{{ unverifiedKit.displayName }}</div>
                <span class="inline-flex items-center gap-1 rounded-full border border-[#d6dbd6] px-2 py-0.5 text-[11px] text-[#4e5955]">
                  <Lock class="h-3 w-3" />
                  <span>Chưa xác minh</span>
                </span>
              </div>
              <div class="mt-1 flex items-center justify-between text-xs text-[#4e5955]">
                <span class="num-tabular">@{{ unverifiedKit.username }} · {{ formatCompactNumber(unverifiedKit.followers) }}</span>
                <span class="text-[#76817d]">Doanh thu được ẩn</span>
              </div>
            </NuxtLink>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
