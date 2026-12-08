# TikTok Intel (MVP)

Nền tảng phân tích nội dung và doanh thu TikTok Shop tại Việt Nam (Content + Commerce Intelligence), triển khai theo kiến trúc serverless trên Cloudflare (`Workers`, `D1`, `Queues`, `Cron`, `R2`) và `Nuxt 3`.

## Cấu trúc Monorepo

```text
.
├─ apps/
│  ├─ api/          # Hono (TypeScript) trên Cloudflare Workers + Drizzle ORM + D1
│  └─ web/          # Nuxt 3 + Tailwind CSS (SSR Media Kit + Dashboard MVP)
├─ packages/
│  └─ shared/       # Kiểu dữ liệu và schema Zod dùng chung (web & api không import chéo)
├─ migrations/      # SQL migration cho Cloudflare D1
├─ scripts/         # Seed dữ liệu mẫu phục vụ phát triển local
└─ .github/workflows/
```

## Chạy môi trường phát triển local

### 1. Cài đặt dependencies
```bash
pnpm install
```

### 2. Khởi tạo D1 local và nạp dữ liệu mẫu
```bash
cp .dev.vars.example apps/api/.dev.vars
pnpm db:migrate:local
pnpm db:seed:local
```

### 3. Chạy API và Web song song
Terminal 1 (Cloudflare Workers API tại `http://127.0.0.1:8787`):
```bash
pnpm dev:api
```
Terminal 2 (Nuxt 3 Web tại `http://localhost:3000`):
```bash
pnpm dev:web
```

## Gắn TikToday API key thật khi sẵn sàng

Mặc định dự án dùng `DATA_PROVIDER_MODE=mock` với dữ liệu mô phỏng nội bộ trong [mock-provider.ts](apps/api/src/providers/mock-provider.ts). Khi có key và tài liệu API thật của TikToday:

1. Điền `TIKTODAY_BASE_URL` và `TIKTODAY_API_KEY` vào `apps/api/.dev.vars` (local) hoặc `wrangler secret put TIKTODAY_API_KEY` (production), đồng thời đổi `DATA_PROVIDER_MODE=tiktoday`.
2. Đối chiếu endpoint và field JSON thật trong [tiktoday-provider.ts](apps/api/src/providers/tiktoday-provider.ts) — mọi dữ liệu thô được chuẩn hóa tại lớp `providers/` nên giao diện và service không cần thay đổi.

## Kiểm thử

```bash
pnpm typecheck
pnpm test
```
