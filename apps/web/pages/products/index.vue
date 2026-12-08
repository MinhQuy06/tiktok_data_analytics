<script setup lang="ts">
import type { NormalizedProduct, ProductCategory } from '@tiktok-intel/shared';
import { ArrowUpRight, Info, RefreshCw, Search } from 'lucide-vue-next';

const { request } = useApi();
const router = useRouter();

const selectedCategory = ref<string>('all');
const sortBy = ref<'revenue' | 'sales'>('revenue');
const searchText = ref('');
const syncing = ref(false);
const syncNotice = ref<string | null>(null);

const { data: categories } = await useAsyncData('product-categories', () =>
  request<ProductCategory[]>('/api/products/categories').catch(() => []),
);

const {
  data: productList,
  pending,
  error,
  refresh,
} = await useAsyncData(
  'top-products',
  () => {
    const params = new URLSearchParams({ sort: sortBy.value, limit: '50' });
    if (selectedCategory.value !== 'all') {
      params.set('category', selectedCategory.value);
    }
    return request<{ recordedDate: string | null; items: NormalizedProduct[] }>(
      `/api/products?${params.toString()}`,
    );
  },
  { watch: [selectedCategory, sortBy] },
);

const filteredItems = computed(() => {
  const items = productList.value?.items ?? [];
  const q = searchText.value.trim().toLowerCase();
  if (!q) return items;
  return items.filter(
    (item) =>
      item.name.toLowerCase().includes(q) ||
      item.shopName.toLowerCase().includes(q) ||
      item.categoryName.toLowerCase().includes(q),
  );
});

const maxRevenue = computed(() =>
  Math.max(...filteredItems.value.map((i) => i.revenueEstimateVnd), 1),
);

async function syncFromProvider() {
  syncing.value = true;
  syncNotice.value = null;
  try {
    const payload =
      selectedCategory.value !== 'all' ? { categoryId: selectedCategory.value } : {};
    const res = await request<{ provider: string; productsWritten: number; recordedDate: string }>(
      '/api/products/sync',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
    syncNotice.value = `Đã đồng bộ ${res.productsWritten} sản phẩm từ ${res.provider} (${res.recordedDate}).`;
    await refresh();
  } catch (err) {
    syncNotice.value = err instanceof Error ? err.message : 'Đồng bộ thất bại.';
  } finally {
    syncing.value = false;
  }
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-[#111715]">Săn sản phẩm win</h1>
        <p class="mt-1 text-sm text-[#4e5955]">
          Bảng xếp hạng sản phẩm affiliate đọc trực tiếp từ snapshot D1.
          <span v-if="productList?.recordedDate" class="ml-1">
            Ngày dữ liệu: <strong class="num-tabular text-[#111715]">{{ productList.recordedDate }}</strong>
          </span>
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="button"
          :disabled="syncing"
          class="inline-flex items-center gap-1.5 rounded-lg bg-[#0d7a6f] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0a635a] disabled:opacity-60 transition-colors"
          @click="syncFromProvider"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': syncing }" />
          <span>{{ syncing ? 'Đang đồng bộ...' : 'Đồng bộ từ nguồn API' }}</span>
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-[#d6dbd6] bg-white px-3.5 py-2 text-xs font-medium text-[#111715] hover:bg-[#eceee9] transition-colors"
          @click="refresh()"
        >
          <span>Tải lại bảng</span>
        </button>
      </div>
    </div>

    <div
      v-if="syncNotice"
      class="rounded-xl border border-[#cfe5e0] bg-[#e6f4f2] px-4 py-2.5 text-xs font-medium text-[#0d7a6f]"
    >
      {{ syncNotice }}
    </div>

    <!-- Filter & Search Toolbar -->
    <div class="rounded-xl border border-[#e1e4de] bg-white p-4 space-y-3">
      <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div class="relative flex-1 max-w-md">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76817d]" />
          <input
            v-model="searchText"
            type="text"
            placeholder="Lọc theo tên sản phẩm hoặc tên shop..."
            class="w-full rounded-lg border border-[#d6dbd6] bg-[#f8f9f7] py-1.5 pl-9 pr-3 text-sm text-[#111715] focus:border-[#0d7a6f] focus:bg-white focus:outline-none"
          />
        </div>

        <div class="flex items-center gap-2">
          <label class="text-xs font-medium text-[#4e5955]" for="sort-select">Xếp theo:</label>
          <select
            id="sort-select"
            v-model="sortBy"
            class="rounded-lg border border-[#d6dbd6] bg-white px-3 py-1.5 text-sm text-[#111715] focus:border-[#0d7a6f] focus:outline-none"
          >
            <option value="revenue">Doanh thu ước tính</option>
            <option value="sales">Lượt bán</option>
          </select>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 pt-1 border-t border-[#eceee9]">
        <button
          type="button"
          class="rounded-full px-3.5 py-1 text-xs font-medium transition-colors"
          :class="
            selectedCategory === 'all'
              ? 'bg-[#111715] text-white'
              : 'border border-[#d6dbd6] bg-white text-[#4e5955] hover:text-[#111715]'
          "
          @click="selectedCategory = 'all'"
        >
          Tất cả danh mục
        </button>
        <button
          v-for="cat in categories ?? []"
          :key="cat.id"
          type="button"
          class="rounded-full px-3.5 py-1 text-xs font-medium transition-colors"
          :class="
            selectedCategory === cat.id
              ? 'bg-[#111715] text-white'
              : 'border border-[#d6dbd6] bg-white text-[#4e5955] hover:text-[#111715]'
          "
          @click="selectedCategory = cat.id"
        >
          {{ cat.name }}
        </button>
      </div>
    </div>

    <div v-if="error" class="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
      Không tải được danh sách sản phẩm: {{ error.message }}
    </div>

    <div v-else-if="pending" class="rounded-xl border border-[#e1e4de] bg-white p-5 space-y-3">
      <div v-for="i in 5" :key="i" class="h-12 rounded-lg bg-[#eceee9] animate-pulse" />
    </div>

    <div
      v-else-if="!filteredItems.length"
      class="rounded-xl border border-[#e1e4de] bg-white p-8 text-center space-y-2"
    >
      <p class="text-sm font-medium text-[#111715]">Không có sản phẩm phù hợp bộ lọc hiện tại.</p>
      <p class="text-xs text-[#4e5955]">
        Thử xóa từ khóa tìm kiếm, chọn "Tất cả danh mục" hoặc nạp dữ liệu mẫu bằng
        <code class="rounded bg-[#eceee9] px-1.5 py-0.5">pnpm db:seed:local</code>.
      </p>
    </div>

    <div v-else class="overflow-x-auto rounded-xl border border-[#e1e4de] bg-white">
      <table class="w-full border-collapse text-left text-sm">
        <thead>
          <tr class="border-b border-[#e1e4de] bg-[#f8f9f7] text-[11px] font-medium uppercase tracking-wide text-[#525c58]">
            <th class="px-4 py-3 w-12">#</th>
            <th class="px-4 py-3">Sản phẩm / Shop</th>
            <th class="px-4 py-3">Danh mục</th>
            <th class="px-4 py-3 text-right">Giá bán</th>
            <th class="px-4 py-3 text-right">Hoa hồng</th>
            <th class="px-4 py-3 text-right">Lượt bán</th>
            <th class="px-4 py-3 text-right">Doanh thu (ước tính)</th>
            <th class="px-4 py-3 text-right">Xu hướng</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-[#eceee9]">
          <tr
            v-for="(item, idx) in filteredItems"
            :key="item.productId"
            class="group hover:bg-[#f8faf9] transition-colors cursor-pointer"
            @click="router.push(`/products/${item.productId}`)"
          >
            <td class="num-tabular px-4 py-3.5 text-xs font-semibold text-[#76817d]">
              {{ String(idx + 1).padStart(2, '0') }}
            </td>
            <td class="px-4 py-3.5">
              <div class="font-medium text-[#111715] group-hover:text-[#0d7a6f] transition-colors">
                {{ item.name }}
              </div>
              <div class="text-xs text-[#76817d]">{{ item.shopName }}</div>
            </td>
            <td class="px-4 py-3.5 text-xs text-[#4e5955]">{{ item.categoryName }}</td>
            <td class="num-tabular px-4 py-3.5 text-right text-[#111715]">
              {{ formatVnd(item.priceVnd) }}
            </td>
            <td class="num-tabular px-4 py-3.5 text-right">
              <span class="rounded bg-[#e6f4f2] px-2 py-0.5 text-xs font-medium text-[#0d7a6f]">
                {{ Math.round(item.commissionRate * 100) }}%
              </span>
            </td>
            <td class="num-tabular px-4 py-3.5 text-right text-[#111715]">
              {{ item.salesCount.toLocaleString('vi-VN') }}
            </td>
            <td class="px-4 py-3.5 text-right">
              <div class="num-tabular font-semibold text-[#111715]">
                {{ formatVnd(item.revenueEstimateVnd) }}
              </div>
              <div class="mt-1 flex items-center justify-end gap-2">
                <span class="text-[11px] text-[#76817d]">
                  Ước tính · {{ formatDateTimeVi(item.estimate.updatedAt) }}
                </span>
                <span class="h-1 w-16 rounded-full bg-[#eceee9] overflow-hidden">
                  <span
                    class="block h-full rounded-full bg-[#0d7a6f]"
                    :style="{ width: `${Math.round((item.revenueEstimateVnd / maxRevenue) * 100)}%` }"
                  />
                </span>
              </div>
            </td>
            <td class="px-4 py-3.5 text-right">
              <NuxtLink
                :to="`/products/${item.productId}`"
                class="inline-flex items-center gap-1 rounded-md border border-[#d6dbd6] bg-white px-2.5 py-1 text-xs font-medium text-[#111715] group-hover:border-[#0d7a6f] group-hover:text-[#0d7a6f] transition-colors"
                @click.stop
              >
                <span>7 ngày</span>
                <ArrowUpRight class="h-3.5 w-3.5" />
              </NuxtLink>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p class="flex items-center gap-2 text-xs text-[#4e5955]">
      <Info class="h-4 w-4 shrink-0 text-[#0d7a6f]" />
      <span>Dữ liệu: TikToday · Mọi số liệu doanh thu và lượt bán là ước tính tham khảo theo snapshot ngày.</span>
    </p>
  </div>
</template>
