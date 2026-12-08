-- Local development seed data for D1 (do not apply to production)

INSERT OR IGNORE INTO users (id, email, google_id, plan) VALUES
  ('user-demo-1', 'demo@tiktokintel.local', 'google-demo-1', 'pro'),
  ('user-koc-1', 'koc.linh@tiktokintel.local', 'google-koc-1', 'free');

INSERT OR IGNORE INTO credit_ledger (id, user_id, delta, type, idempotency_key, ref_id) VALUES
  ('led-seed-1', 'user-demo-1', 50, 'TOPUP', 'seed-topup-demo-1', NULL);

INSERT OR IGNORE INTO koc_media_kits (id, username, owner_user_id, verified, verification_code, display_name, bio, pricing_json, updated_at) VALUES
  (
    'mk-1',
    'linhbeauty.vn',
    'user-koc-1',
    1,
    'TTI-VERIFIED',
    'Linh Nguyen Beauty',
    'Review mỹ phẩm & skincare thật tâm. Đã xác minh quyền sở hữu.',
    '[{"name":"Video TikTok Review (60s)","deliverables":"1 video gắn giỏ hàng + 7 ngày giữ link bio","priceVnd":3500000},{"name":"Livestream Phiên Chiều (2h)","deliverables":"Ghim tối đa 8 sản phẩm + cắt clip highlight","priceVnd":6000000}]',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  ),
  (
    'mk-2',
    'minhgiadung',
    NULL,
    0,
    NULL,
    'Minh Review Gia Dụng',
    'Đồ gia dụng thông minh giá sinh viên.',
    '[]',
    strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  );

-- 7 days of product snapshots across 3 categories
INSERT OR IGNORE INTO product_snapshots (product_id, category_id, product_name, shop_name, price_vnd, commission_rate, revenue_estimate, sales_count, recorded_date) VALUES
  ('prod-101', 'lam-dep', 'Serum Vitamin C 20% Sáng Da 30ml', 'Aura Lab Official', 249000, 0.15, 485000000, 1947, date('now', '-6 days')),
  ('prod-101', 'lam-dep', 'Serum Vitamin C 20% Sáng Da 30ml', 'Aura Lab Official', 249000, 0.15, 512000000, 2056, date('now', '-5 days')),
  ('prod-101', 'lam-dep', 'Serum Vitamin C 20% Sáng Da 30ml', 'Aura Lab Official', 249000, 0.15, 538000000, 2160, date('now', '-4 days')),
  ('prod-101', 'lam-dep', 'Serum Vitamin C 20% Sáng Da 30ml', 'Aura Lab Official', 249000, 0.15, 590000000, 2369, date('now', '-3 days')),
  ('prod-101', 'lam-dep', 'Serum Vitamin C 20% Sáng Da 30ml', 'Aura Lab Official', 249000, 0.15, 625000000, 2510, date('now', '-2 days')),
  ('prod-101', 'lam-dep', 'Serum Vitamin C 20% Sáng Da 30ml', 'Aura Lab Official', 249000, 0.15, 668000000, 2682, date('now', '-1 days')),
  ('prod-101', 'lam-dep', 'Serum Vitamin C 20% Sáng Da 30ml', 'Aura Lab Official', 249000, 0.15, 715000000, 2871, date('now')),

  ('prod-102', 'lam-dep', 'Kem Chống Nắng Nâng Tông Kiềm Dầu 50g', 'Suncare VN', 189000, 0.18, 320000000, 1693, date('now', '-6 days')),
  ('prod-102', 'lam-dep', 'Kem Chống Nắng Nâng Tông Kiềm Dầu 50g', 'Suncare VN', 189000, 0.18, 345000000, 1825, date('now', '-5 days')),
  ('prod-102', 'lam-dep', 'Kem Chống Nắng Nâng Tông Kiềm Dầu 50g', 'Suncare VN', 189000, 0.18, 360000000, 1904, date('now', '-4 days')),
  ('prod-102', 'lam-dep', 'Kem Chống Nắng Nâng Tông Kiềm Dầu 50g', 'Suncare VN', 189000, 0.18, 389000000, 2058, date('now', '-3 days')),
  ('prod-102', 'lam-dep', 'Kem Chống Nắng Nâng Tông Kiềm Dầu 50g', 'Suncare VN', 189000, 0.18, 410000000, 2169, date('now', '-2 days')),
  ('prod-102', 'lam-dep', 'Kem Chống Nắng Nâng Tông Kiềm Dầu 50g', 'Suncare VN', 189000, 0.18, 438000000, 2317, date('now', '-1 days')),
  ('prod-102', 'lam-dep', 'Kem Chống Nắng Nâng Tông Kiềm Dầu 50g', 'Suncare VN', 189000, 0.18, 472000000, 2497, date('now')),

  ('prod-201', 'gia-dung', 'Máy Hút Bụi Cầm Tay Không Dây Pro', 'HomeSmart Store', 590000, 0.12, 410000000, 694, date('now', '-6 days')),
  ('prod-201', 'gia-dung', 'Máy Hút Bụi Cầm Tay Không Dây Pro', 'HomeSmart Store', 590000, 0.12, 435000000, 737, date('now', '-5 days')),
  ('prod-201', 'gia-dung', 'Máy Hút Bụi Cầm Tay Không Dây Pro', 'HomeSmart Store', 590000, 0.12, 452000000, 766, date('now', '-4 days')),
  ('prod-201', 'gia-dung', 'Máy Hút Bụi Cầm Tay Không Dây Pro', 'HomeSmart Store', 590000, 0.12, 479000000, 811, date('now', '-3 days')),
  ('prod-201', 'gia-dung', 'Máy Hút Bụi Cầm Tay Không Dây Pro', 'HomeSmart Store', 590000, 0.12, 504000000, 854, date('now', '-2 days')),
  ('prod-201', 'gia-dung', 'Máy Hút Bụi Cầm Tay Không Dây Pro', 'HomeSmart Store', 590000, 0.12, 530000000, 898, date('now', '-1 days')),
  ('prod-201', 'gia-dung', 'Máy Hút Bụi Cầm Tay Không Dây Pro', 'HomeSmart Store', 590000, 0.12, 565000000, 957, date('now')),

  ('prod-301', 'thoi-trang', 'Áo Khoác Gió Chống UV Form Rộng', 'LocalBasic Studio', 279000, 0.14, 290000000, 1039, date('now', '-6 days')),
  ('prod-301', 'thoi-trang', 'Áo Khoác Gió Chống UV Form Rộng', 'LocalBasic Studio', 279000, 0.14, 308000000, 1103, date('now', '-5 days')),
  ('prod-301', 'thoi-trang', 'Áo Khoác Gió Chống UV Form Rộng', 'LocalBasic Studio', 279000, 0.14, 322000000, 1154, date('now', '-4 days')),
  ('prod-301', 'thoi-trang', 'Áo Khoác Gió Chống UV Form Rộng', 'LocalBasic Studio', 279000, 0.14, 340000000, 1218, date('now', '-3 days')),
  ('prod-301', 'thoi-trang', 'Áo Khoác Gió Chống UV Form Rộng', 'LocalBasic Studio', 279000, 0.14, 355000000, 1272, date('now', '-2 days')),
  ('prod-301', 'thoi-trang', 'Áo Khoác Gió Chống UV Form Rộng', 'LocalBasic Studio', 279000, 0.14, 376000000, 1347, date('now', '-1 days')),
  ('prod-301', 'thoi-trang', 'Áo Khoác Gió Chống UV Form Rộng', 'LocalBasic Studio', 279000, 0.14, 398000000, 1426, date('now'));

INSERT OR IGNORE INTO creator_snapshots (username, followers, avg_views, engagement_rate, revenue_estimate, recorded_date) VALUES
  ('linhbeauty.vn', 245000, 68000, 6.4, 185000000, date('now', '-1 days')),
  ('linhbeauty.vn', 248500, 71200, 6.6, 194000000, date('now')),
  ('minhgiadung', 112000, 42000, 5.1, 92000000, date('now'));
