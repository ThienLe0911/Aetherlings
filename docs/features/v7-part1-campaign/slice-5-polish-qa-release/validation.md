# Validation — Lát 5 (V7.5): Live Minimap, Title Screen & Màn Kết Phần 1

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-S5-01 | AC-1 | Mở `/` lần đầu | Title Screen hiển thị logo **AETHERLINGS**, nút `Bắt Đầu / Tiếp Tục`, nền 3D live | E2E/Visual | PASS (`v7_s4_title_screen.png`) |
| TC-S5-02 | AC-2 | Vào `elderwood_sanctum` & quan sát góc phải | Minimap vẽ địa hình, hero, Đền, Cổng, Boss & dấu `?` | E2E/Visual | PASS (`v7_s4_sanctum_minimap.png`) |
| TC-S5-03 | AC-3 | Kích hoạt `part1_victory` | Victory Modal hiển thị tổng kết + nút xuất save Phần 2 | E2E/Visual | PASS (`v7_s4_part1_victory.png`) |
| TC-S5-04 | AC-4 | Chạy full `npm test` + full `playwright test` | `40/40` unit PASS, `5/5` E2E PASS, `0` lỗi console/WebGL | Unit/E2E | PASS (`215/215` unit, `5/5` E2E) |

## Tổng kết Release V7.5 — Hoàn Thành Phần 1 (2026-12-30)
- `npx tsc --noEmit`: `0` lỗi.
- `npm test`: **`40/40` file test, `215/215 PASS`**.
- `npm run build`: hoàn tất sạch (`1.04s`).
- Playwright E2E (`tests/e2e/v4-ori-exploration.spec.ts`): **`5/5 PASS`** (`1.7m`, `0` lỗi console/pageerror/WebGL, `0` tràn lề mobile `844×390`).
- Đã kiểm tra trực quan: `v7_s4_title_screen.png`, `v7_s4_sanctum_minimap.png`, `v7_s4_final_boss_p3.png`, `v7_s4_part1_victory.png`.
