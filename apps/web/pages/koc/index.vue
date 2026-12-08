<script setup lang="ts">
import type { CreatorLookupResult } from '@tiktok-intel/shared';
import { Database, ExternalLink, Search } from 'lucide-vue-next';

const route = useRoute();
const { request } = useApi();

const initialQuery = typeof route.query.q === 'string' && route.query.q ? route.query.q : 'linhbeauty.vn';
const usernameInput = ref(initialQuery);
const lookupResult = ref<CreatorLookupResult | null>(null);
const loading = ref(false);
const errorMsg = ref<string | null>(null);

async function runLookup(target?: string) {
  const query = (target ?? usernameInput.value).trim().replace(/^@+/, '');
  if (!query) return;

  usernameInput.value = query;
  loading.value = true;
  errorMsg.value = null;

  try {
    lookupResult.value = await request<CreatorLookupResult>(
      `/api/creators/${encodeURIComponent(query)}`,
    );
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : 'Lỗi tra cứu KOC.';
    lookupResult.value = null;
  } finally {
    loading.value = false;
  }
}

watch(
  () => route.query.q,
  (nextQ) => {
    if (typeof nextQ === 'string' && nextQ.trim()) {
      runLookup(nextQ);
    }
  },
);

onMounted(() => {
  runLookup(initialQuery);
});
</script>

<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-bold tracking-tight text-[#111715]">Soi KOC & Affiliate</h1>
      <p class="mt-1 text-sm text-[#4e5955]">
        Nhập @username để kiểm tra hiệu suất kênh, tỷ lệ tương tác và doanh thu ước tính qua 3 lớp cache.
      </p>
    </div>

    <div class="rounded-xl border border-[#e1e4de] bg-white p-4 space-y-3">
      <form class="flex flex-col gap-3 sm:flex-row" @submit.prevent="runLookup()">
        <div class="relative flex-1">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76817d]" />
          <input
            v-model="usernameInput"
            type="text"
            placeholder="Nhập @username (ví dụ: linhbeauty.vn)"
            class="w-full rounded-lg border border-[#d6dbd6] bg-[#f8f9f7] py-2 pl-9 pr-3 text-sm text-[#111715] focus:border-[#0d7a6f] focus:bg-white focus:outline-none"
          />
        </div>
        <button
          type="submit"
          :disabled="loading"
          class="rounded-lg bg-[#0d7a6f] px-5 py-2 text-sm font-medium text-white hover:bg-[#0a635a] disabled:opacity-60 transition-colors"
        >
          {{ loading ? 'Đang tra cứu...' : 'Tra cứu KOC' }}
        </button>
      </form>

      <div class="flex flex-wrap items-center gap-2 text-xs text-[#4e5955]">
        <span>Mẫu thử nhanh:</span>
        <button
          v-for="sample in ['linhbeauty.vn', 'minhgiadung', 'khanhlinh.review']"
          :key="sample"
          type="button"
          class="rounded-full border border-[#d6dbd6] bg-[#f8f9f7] px-3 py-1 hover:border-[#0d7a6f] hover:text-[#0d7a6f] transition-colors"
          @click="runLookup(sample)"
        >
          @{{ sample }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="rounded-xl border border-[#e1e4de] bg-white p-6 space-y-4">
      <div class="h-14 w-1/2 rounded-lg bg-[#eceee9] animate-pulse" />
      <div class="h-24 rounded-lg bg-[#eceee9] animate-pulse" />
    </div>

    <div v-else-if="errorMsg" class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      {{ errorMsg }}
    </div>

    <section
      v-else-if="lookupResult"
      class="rounded-xl border border-[#e1e4de] bg-white overflow-hidden"
    >
      <div class="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between border-b border-[#e1e4de]">
        <div class="flex items-start gap-4">
          <img
            :src="lookupResult.creator.avatarUrl"
            :alt="lookupResult.creator.displayName"
            class="h-14 w-14 rounded-full border border-[#e1e4de] bg-[#f8f9f7]"
          />
          <div>
            <div class="flex flex-wrap items-center gap-2">
              <h2 class="text-xl font-bold text-[#111715]">
                {{ lookupResult.creator.displayName }}
              </h2>
              <span class="num-tabular inline-flex items-center gap-1 rounded bg-[#e6f4f2] px-2 py-0.5 text-[11px] font-medium text-[#0d7a6f]">
                <Database class="h-3 w-3" />
                <span>{{ lookupResult.cacheStatus }}</span>
              </span>
            </div>
            <div class="num-tabular text-sm text-[#4e5955]">
              @{{ lookupResult.creator.username }} · {{ lookupResult.creator.category }}
            </div>
            <p class="mt-2 max-w-2xl text-sm text-[#4e5955]">{{ lookupResult.creator.bio }}</p>
          </div>
        </div>

        <NuxtLink
          :to="`/koc/${lookupResult.creator.username}`"
          class="inline-flex items-center gap-1.5 self-start rounded-lg bg-[#111715] px-4 py-2 text-sm font-medium text-white hover:bg-[#0d7a6f] transition-colors"
        >
          <span>Mở Media Kit công khai</span>
          <ExternalLink class="h-4 w-4" />
        </NuxtLink>
      </div>

      <div class="grid grid-cols-2 divide-y divide-[#e1e4de] sm:grid-cols-5 sm:divide-y-0 sm:divide-x">
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Followers</div>
          <div class="num-tabular mt-1 text-lg font-semibold text-[#111715]">
            {{ formatCompactNumber(lookupResult.creator.followers) }}
          </div>
        </div>
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Views TB / 30 ngày</div>
          <div class="num-tabular mt-1 text-lg font-semibold text-[#111715]">
            {{ formatCompactNumber(lookupResult.creator.avgViews30d) }}
          </div>
        </div>
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Tỷ lệ tương tác</div>
          <div class="num-tabular mt-1 text-lg font-semibold text-[#111715]">
            {{ lookupResult.creator.engagementRate }}%
          </div>
        </div>
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Doanh thu tháng (ước tính)</div>
          <div class="num-tabular mt-1 text-lg font-semibold text-[#0d7a6f]">
            {{ formatVnd(lookupResult.creator.estimatedMonthlyRevenueVnd) }}
          </div>
        </div>
        <div class="p-4 sm:px-5">
          <div class="text-xs text-[#4e5955]">Hoa hồng ước tính</div>
          <div class="num-tabular mt-1 text-lg font-semibold text-[#111715]">
            {{ formatVnd(lookupResult.creator.estimatedCommissionVnd) }}
          </div>
        </div>
      </div>

      <div class="bg-[#f8f9f7] px-6 py-3 border-t border-[#e1e4de] text-xs text-[#4e5955] flex flex-wrap justify-between gap-2">
        <span>{{ lookupResult.creator.estimate.disclaimer }}</span>
        <span class="num-tabular">
          Nguồn: {{ lookupResult.creator.estimate.source }} · {{ formatDateTimeVi(lookupResult.creator.estimate.updatedAt) }}
        </span>
      </div>
    </section>
  </div>
</template>
