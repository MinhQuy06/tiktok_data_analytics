<script setup lang="ts">
import type { KocMediaKitPublic, MediaKitClaimResult } from '@tiktok-intel/shared';
import { BadgeCheck, Check, Copy, Lock, Printer, ShieldCheck } from 'lucide-vue-next';

const route = useRoute();
const { request } = useApi();

const username = computed(() =>
  String(route.params.username || '').trim().replace(/^@+/, '').toLowerCase(),
);

const {
  data: kit,
  error,
  pending,
  refresh,
} = await useAsyncData(
  () => `media-kit-${username.value}`,
  () => request<KocMediaKitPublic>(`/api/media-kits/${encodeURIComponent(username.value)}`),
);

const copied = ref(false);
const showVerifyBox = ref(false);
const claimResult = ref<MediaKitClaimResult | null>(null);
const verifyBioInput = ref('');
const verifyError = ref<string | null>(null);
const verifyBusy = ref(false);

useSeoMeta({
  title: () =>
    kit.value
      ? `${kit.value.displayName} (@${kit.value.username}) — Media Kit | TikTok Intel`
      : 'Media Kit KOC | TikTok Intel',
  description: () =>
    kit.value
      ? `Media Kit chính thức của ${kit.value.displayName}: ${formatCompactNumber(kit.value.followers)} followers, tỷ lệ tương tác ${kit.value.engagementRate}%.`
      : 'Hồ sơ năng lực và bảng giá booking KOC TikTok Shop.',
  ogTitle: () =>
    kit.value ? `${kit.value.displayName} (@${kit.value.username}) — Media Kit` : 'Media Kit KOC',
  ogDescription: () =>
    kit.value
      ? `${formatCompactNumber(kit.value.followers)} followers · ${formatCompactNumber(kit.value.avgViews30d)} views TB`
      : '',
  ogImage: () => kit.value?.avatarUrl || '',
});

async function copyShareUrl() {
  if (typeof window === 'undefined' || !navigator.clipboard) return;
  await navigator.clipboard.writeText(window.location.href);
  copied.value = true;
  setTimeout(() => {
    copied.value = false;
  }, 2000);
}

function printPdf() {
  if (typeof window !== 'undefined') {
    window.print();
  }
}

async function startClaim() {
  verifyBusy.value = true;
  verifyError.value = null;
  try {
    claimResult.value = await request<MediaKitClaimResult>(
      `/api/media-kits/${encodeURIComponent(username.value)}/claim`,
      { method: 'POST', userId: 'user-demo-1' },
    );
    verifyBioInput.value = `Booking hợp tác nhãn hàng · ${claimResult.value.verificationCode}`;
  } catch (err) {
    verifyError.value = err instanceof Error ? err.message : 'Không tạo được mã xác minh.';
  } finally {
    verifyBusy.value = false;
  }
}

async function submitVerify() {
  verifyBusy.value = true;
  verifyError.value = null;
  try {
    await request<KocMediaKitPublic>(
      `/api/media-kits/${encodeURIComponent(username.value)}/verify`,
      {
        method: 'POST',
        userId: 'user-demo-1',
        body: JSON.stringify({ userId: 'user-demo-1', bioText: verifyBioInput.value }),
      },
    );
    showVerifyBox.value = false;
    claimResult.value = null;
    await refresh();
  } catch (err) {
    verifyError.value = err instanceof Error ? err.message : 'Xác minh thất bại.';
  } finally {
    verifyBusy.value = false;
  }
}
</script>

<template>
  <div class="space-y-6 max-w-4xl">
    <div v-if="error" class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      {{ error.message }}
    </div>

    <div v-else-if="pending" class="rounded-xl border border-[#e1e4de] bg-white p-6 space-y-4">
      <div class="h-16 w-2/3 rounded-lg bg-[#eceee9] animate-pulse" />
      <div class="h-28 rounded-lg bg-[#eceee9] animate-pulse" />
    </div>

    <template v-else-if="kit">
      <!-- Talent Identity Sheet -->
      <section class="rounded-2xl border border-[#e1e4de] bg-white overflow-hidden">
        <div class="p-6 sm:p-8 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between border-b border-[#e1e4de]">
          <div class="flex items-start gap-4">
            <img
              :src="kit.avatarUrl"
              :alt="kit.displayName"
              class="h-16 w-16 rounded-full border border-[#e1e4de] bg-[#f8f9f7]"
            />
            <div>
              <div class="flex flex-wrap items-center gap-2">
                <h1 class="text-2xl font-bold tracking-tight text-[#111715]">{{ kit.displayName }}</h1>
                <span
                  v-if="kit.verified"
                  class="inline-flex items-center gap-1 rounded-full bg-[#e6f4f2] px-2.5 py-0.5 text-xs font-medium text-[#0d7a6f]"
                >
                  <BadgeCheck class="h-3.5 w-3.5" />
                  <span>Đã xác minh</span>
                </span>
                <span
                  v-else
                  class="inline-flex items-center gap-1 rounded-full border border-[#d6dbd6] px-2.5 py-0.5 text-xs text-[#4e5955]"
                >
                  <Lock class="h-3 w-3" />
                  <span>Chưa xác minh chủ sở hữu</span>
                </span>
              </div>
              <div class="num-tabular mt-0.5 text-sm text-[#4e5955]">
                @{{ kit.username }} · Ngách {{ kit.category }}
              </div>
              <p class="mt-2.5 max-w-xl text-sm leading-relaxed text-[#4e5955]">{{ kit.bio }}</p>
            </div>
          </div>

          <div class="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg border border-[#d6dbd6] bg-white px-3.5 py-2 text-sm font-medium text-[#111715] hover:bg-[#f4f5f2] transition-colors"
              @click="copyShareUrl"
            >
              <Check v-if="copied" class="h-4 w-4 text-[#0d7a6f]" />
              <Copy v-else class="h-4 w-4" />
              <span>{{ copied ? 'Đã chép link' : 'Chép link' }}</span>
            </button>
            <button
              type="button"
              class="inline-flex items-center gap-1.5 rounded-lg bg-[#0d7a6f] px-4 py-2 text-sm font-medium text-white hover:bg-[#0a635a] transition-colors"
              @click="printPdf"
            >
              <Printer class="h-4 w-4" />
              <span>Xuất PDF</span>
            </button>
          </div>
        </div>

        <div class="grid grid-cols-2 divide-y divide-[#e1e4de] sm:grid-cols-4 sm:divide-y-0 sm:divide-x">
          <div class="p-5">
            <div class="text-xs text-[#4e5955]">Followers</div>
            <div class="num-tabular mt-1 text-2xl font-bold text-[#111715]">
              {{ formatCompactNumber(kit.followers) }}
            </div>
          </div>
          <div class="p-5">
            <div class="text-xs text-[#4e5955]">Views TB (30 ngày)</div>
            <div class="num-tabular mt-1 text-2xl font-bold text-[#111715]">
              {{ formatCompactNumber(kit.avgViews30d) }}
            </div>
          </div>
          <div class="p-5">
            <div class="text-xs text-[#4e5955]">Tỷ lệ tương tác</div>
            <div class="num-tabular mt-1 text-2xl font-bold text-[#111715]">
              {{ kit.engagementRate }}%
            </div>
          </div>
          <div class="p-5">
            <div class="text-xs text-[#4e5955]">Doanh thu tháng (ước tính)</div>
            <div
              v-if="kit.verified && kit.estimatedMonthlyRevenueVnd !== null"
              class="num-tabular mt-1 text-2xl font-bold text-[#0d7a6f]"
            >
              {{ formatVnd(kit.estimatedMonthlyRevenueVnd) }}
            </div>
            <div v-else class="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#4e5955]">
              <Lock class="h-3.5 w-3.5 shrink-0" />
              <span>Ẩn theo chính sách riêng tư</span>
            </div>
          </div>
        </div>
      </section>

      <!-- Ownership Verification Flow (Only visible when unverified) -->
      <section
        v-if="!kit.verified"
        class="no-print rounded-2xl border border-[#d6dbd6] bg-white p-5 space-y-3"
      >
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div class="flex items-start gap-3">
            <ShieldCheck class="h-5 w-5 shrink-0 text-[#0d7a6f] mt-0.5" />
            <div>
              <h2 class="text-sm font-semibold text-[#111715]">Bạn là chủ kênh @{{ kit.username }}?</h2>
              <p class="text-xs text-[#4e5955]">
                Xác minh quyền sở hữu bằng mã dán vào Bio TikTok để mở khóa doanh thu ước tính và bảng giá booking.
              </p>
            </div>
          </div>
          <button
            v-if="!showVerifyBox"
            type="button"
            class="self-start rounded-lg border border-[#0d7a6f] px-3.5 py-1.5 text-xs font-medium text-[#0d7a6f] hover:bg-[#e6f4f2] transition-colors"
            @click="showVerifyBox = true; startClaim()"
          >
            Nhận mã xác minh
          </button>
        </div>

        <div v-if="showVerifyBox" class="border-t border-[#eceee9] pt-4 space-y-3">
          <div v-if="verifyError" class="rounded-lg bg-red-50 p-3 text-xs text-red-800">
            {{ verifyError }}
          </div>
          <div v-if="claimResult" class="space-y-2 text-xs">
            <p class="text-[#111715]">
              Mã của bạn: <strong class="num-tabular rounded bg-[#e6f4f2] px-2 py-0.5 text-[#0d7a6f]">{{ claimResult.verificationCode }}</strong>
            </p>
            <label class="block text-[#4e5955]" for="bio-verify">
              Nội dung Bio để kiểm tra (mô phỏng dán vào Bio TikTok):
            </label>
            <div class="flex flex-col gap-2 sm:flex-row">
              <input
                id="bio-verify"
                v-model="verifyBioInput"
                type="text"
                class="flex-1 rounded-lg border border-[#d6dbd6] px-3 py-1.5 text-sm text-[#111715]"
              />
              <button
                type="button"
                :disabled="verifyBusy"
                class="rounded-lg bg-[#0d7a6f] px-4 py-1.5 text-xs font-medium text-white hover:bg-[#0a635a]"
                @click="submitVerify"
              >
                {{ verifyBusy ? 'Đang kiểm tra...' : 'Xác minh ngay' }}
              </button>
            </div>
          </div>
        </div>
      </section>

      <!-- Booking Rate Card -->
      <section class="rounded-2xl border border-[#e1e4de] bg-white overflow-hidden">
        <div class="px-6 py-4 border-b border-[#e1e4de]">
          <h2 class="text-base font-semibold text-[#111715]">Bảng giá booking tham khảo</h2>
        </div>

        <div v-if="!kit.packages.length" class="p-6 text-sm text-[#4e5955]">
          KOC chưa thiết lập gói booking công khai trên Media Kit này.
        </div>

        <div v-else class="divide-y divide-[#eceee9]">
          <div
            v-for="pkg in kit.packages"
            :key="pkg.name"
            class="flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div class="font-medium text-[#111715]">{{ pkg.name }}</div>
              <div class="text-sm text-[#4e5955]">{{ pkg.deliverables }}</div>
            </div>
            <div class="num-tabular text-base font-semibold text-[#0d7a6f]">
              {{ formatVnd(pkg.priceVnd) }}
            </div>
          </div>
        </div>
      </section>

      <p class="text-xs text-[#4e5955]">
        {{ kit.estimateDisclaimer }} · Cập nhật lúc {{ formatDateTimeVi(kit.updatedAt) }}
      </p>
    </template>
  </div>
</template>
