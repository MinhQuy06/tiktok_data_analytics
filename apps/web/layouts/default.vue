<script setup lang="ts">
import type { CreditBalanceSummary } from '@tiktok-intel/shared';
import {
  Activity,
  BadgeCheck,
  BarChart3,
  Coins,
  LayoutDashboard,
  Menu,
  Search,
  TrendingUp,
  X,
} from 'lucide-vue-next';

const route = useRoute();
const router = useRouter();
const { request } = useApi();

const mobileMenuOpen = ref(false);
const quickSearch = ref('');

interface HealthData {
  provider: { ok: boolean; provider: string };
}

const { data: health } = await useAsyncData('layout-health', () =>
  request<HealthData>('/api/health').catch(() => null),
);

const { data: creditBalance } = await useAsyncData('layout-credits', () =>
  request<CreditBalanceSummary>('/api/credits/balance', { userId: 'user-demo-1' }).catch(() => null),
);

const navItems = [
  { to: '/', label: 'Tổng quan', icon: LayoutDashboard, exact: true },
  { to: '/products', label: 'Săn sản phẩm win', icon: TrendingUp, exact: false },
  { to: '/koc', label: 'Soi KOC & Affiliate', icon: Search, exact: false },
  { to: '/koc/linhbeauty.vn', label: 'Media Kit mẫu', icon: BadgeCheck, exact: true },
];

function isActive(item: (typeof navItems)[number]) {
  if (item.exact) return route.path === item.to;
  if (item.to === '/koc' && route.path === '/koc/linhbeauty.vn') return false;
  return route.path.startsWith(item.to);
}

function submitQuickSearch() {
  const q = quickSearch.value.trim();
  if (!q) return;
  mobileMenuOpen.value = false;
  const cleaned = q.replace(/^@+/, '');
  router.push(`/koc?q=${encodeURIComponent(cleaned)}`);
  quickSearch.value = '';
}
</script>

<template>
  <div class="min-h-screen flex flex-col lg:flex-row bg-[#f4f5f2] text-[#111715]">
    <!-- Desktop Left Navigation Rail -->
    <aside
      class="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#101614] text-[#e8ecea] border-r border-[#1f2825]"
    >
      <div class="flex h-16 items-center gap-3 px-5 border-b border-[#1f2825]">
        <NuxtLink to="/" class="flex items-center gap-2.5">
          <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0d7a6f] text-white">
            <BarChart3 class="h-4 w-4" />
          </span>
          <div class="leading-tight">
            <div class="text-sm font-semibold tracking-tight text-white">TikTok Intel</div>
            <div class="text-[11px] text-[#8b9893]">Commerce Analytics</div>
          </div>
        </NuxtLink>
      </div>

      <nav class="flex-1 space-y-1 px-3 py-5">
        <NuxtLink
          v-for="item in navItems"
          :key="item.to"
          :to="item.to"
          class="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors"
          :class="
            isActive(item)
              ? 'bg-[#1b2723] text-white border border-[#2a3b35]'
              : 'text-[#9aa6a1] hover:bg-[#161f1c] hover:text-white border border-transparent'
          "
        >
          <component
            :is="item.icon"
            class="h-4 w-4 shrink-0"
            :class="isActive(item) ? 'text-[#2dd4bf]' : 'text-[#778580]'"
          />
          <span>{{ item.label }}</span>
        </NuxtLink>
      </nav>

      <div class="border-t border-[#1f2825] p-4 space-y-3 text-xs">
        <div class="flex items-center justify-between rounded-lg bg-[#161f1c] px-3 py-2.5 border border-[#222d29]">
          <span class="inline-flex items-center gap-1.5 text-[#9aa6a1]">
            <Coins class="h-3.5 w-3.5 text-[#2dd4bf]" />
            <span>Demo Credit</span>
          </span>
          <span class="num-tabular font-semibold text-white">
            {{ creditBalance ? creditBalance.availableCredits : '—' }}
          </span>
        </div>

        <div class="flex items-center justify-between px-1 text-[11px] text-[#8b9893]">
          <span class="inline-flex items-center gap-1.5">
            <span
              class="h-2 w-2 rounded-full"
              :class="health?.provider?.ok ? 'bg-[#10b981]' : 'bg-amber-400'"
            />
            <span>{{ health?.provider?.ok ? 'API Online' : 'API Offline' }}</span>
          </span>
          <span class="num-tabular uppercase">{{ health?.provider?.provider ?? 'MOCK' }}</span>
        </div>
      </div>
    </aside>

    <!-- Main Content Shell -->
    <div class="flex-1 flex flex-col lg:pl-64 min-w-0">
      <!-- Top Command Bar -->
      <header
        class="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[#e1e4de] bg-white px-4 sm:px-6"
      >
        <div class="flex items-center gap-3 lg:hidden">
          <button
            type="button"
            class="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#e1e4de] text-[#111715]"
            aria-label="Mở menu điều hướng"
            @click="mobileMenuOpen = !mobileMenuOpen"
          >
            <X v-if="mobileMenuOpen" class="h-4 w-4" />
            <Menu v-else class="h-4 w-4" />
          </button>
          <NuxtLink to="/" class="font-semibold text-sm text-[#111715]">TikTok Intel</NuxtLink>
        </div>

        <form class="relative flex-1 max-w-md" @submit.prevent="submitQuickSearch">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#76817d]" />
          <input
            v-model="quickSearch"
            type="text"
            placeholder="Tra nhanh @username KOC (ví dụ: linhbeauty.vn)..."
            class="w-full rounded-lg border border-[#e1e4de] bg-[#f8f9f7] py-1.5 pl-9 pr-16 text-sm text-[#111715] placeholder-[#76817d] transition-colors focus:border-[#0d7a6f] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            class="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md bg-[#111715] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#0d7a6f] transition-colors"
          >
            Soi
          </button>
        </form>

        <div class="hidden sm:flex items-center gap-3 text-xs text-[#4e5955]">
          <span class="inline-flex items-center gap-1.5 rounded-md border border-[#e1e4de] bg-[#f8f9f7] px-2.5 py-1">
            <Activity class="h-3.5 w-3.5 text-[#0d7a6f]" />
            <span>Dữ liệu: TikToday · Số liệu doanh thu là ước tính</span>
          </span>
        </div>
      </header>

      <!-- Mobile Drawer -->
      <div
        v-if="mobileMenuOpen"
        class="no-print border-b border-[#e1e4de] bg-[#101614] px-4 py-3 text-white lg:hidden"
      >
        <nav class="space-y-1">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium"
            :class="isActive(item) ? 'bg-[#1b2723] text-white' : 'text-[#9aa6a1]'"
            @click="mobileMenuOpen = false"
          >
            <component :is="item.icon" class="h-4 w-4" />
            <span>{{ item.label }}</span>
          </NuxtLink>
        </nav>
      </div>

      <main class="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl w-full mx-auto">
        <slot />
      </main>
    </div>
  </div>
</template>
