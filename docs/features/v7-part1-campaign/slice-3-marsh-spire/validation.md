# Validation — Lát 3 (V7.4): Nâng Tầm Chiến Đấu, Đầm Lầy Sương Độc & Tháp Rễ Chọc Trời

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-S3-01 | AC-1 | Bị đánh về `0 HP` / nhấn `[H]` khi `soul >= 30` | `hp === 0` → `hero_defeated` → hồi sinh tại `activeShrineId` & reset Boss; `[H]` trừ `30 soul` hồi `+35% Max HP` | Unit | PASS (`v7-slice3-marsh-spire-combat.spec.ts`) |
| TC-S3-02 | AC-2 | Đánh Boss bằng `[2]` vs `[1]`, hạ quái | `[2]` phá giáp nhanh hơn `2x`; vỡ giáp choáng `2.6s` & `1.5x` sát thương; hạ quái sinh `essenceOrbs` | Unit | PASS (`v7-slice3-marsh-spire-combat.spec.ts`) |
| TC-S3-03 | AC-3 | Nhặt & lắp 2 Ngọc Cổ Ngữ (`relic_long_blade`, `relic_vampire_petal`, …) | Tối đa 2 viên, đúng hiệu ứng hồi máu / tầm đánh / giảm sát thương, persist qua reload | Unit/E2E | PASS (`v7_s3_relics_modal.png`) |
| TC-S3-04 | AC-4 | Đi vào `toxic_pool`, `thorn_bed`, đứng trên bệ `crumble`, tiếp cận `mist_wraith` | `toxicSlowTimer > 0` & rút máu; gai gây sát thương hất nảy; bệ rung rồi biến mất; `mist_wraith` bắn `wraith_orb` | Unit | PASS (`v7-slice3-marsh-spire-combat.spec.ts`) |
| TC-S3-05 | AC-5 | Hạ `boss_primal_wolf` rồi dùng `↓ + J` trên không | `+180` Tinh Hoa, mở `spirit_slam` & `skyroot_spire`, chạm đất tạo sóng xung kích | Unit/E2E | PASS (`v7_s3_boss2_primal.png`) |
| TC-S3-06 | AC-6 | Lên `skyroot_spire`, mở cổng, chạm Điện Sao Trời & bấm `[R]` | Đủ `12/12` Mảnh Hồn, mở `star_flare` & `elderwood_sanctum`, nổ diện rộng `6m` | Unit/E2E | PASS (`v7_s3_spire_star.png`) |
| TC-S3-07 | AC-7 | `setBossBattle(true/false)`, E2E chụp `v7_s3_marsh_wide.png`, `v7_s3_boss2_primal.png`, `v7_s3_spire_star.png`, `v7_s3_relics_modal.png` | Headless an toàn, `0` lỗi console/WebGL, `0` tràn lề mobile | Unit/E2E/Visual | PASS (đã vẽ tay `mist_wraith`, `toxic_pool`, `thorn_bed`) |

## Tổng kết kiểm chứng V7.4 (2026-12-30)
- `npx tsc --noEmit`: `0` lỗi.
- `npm test`: **`39/39` file test, `211/211 PASS`** (gồm `7/7` ca mới Lát 3 + toàn bộ `204` ca nền).
- `npm run build`: hoàn tất sạch (`993ms`).
- Playwright E2E: **`4/4 PASS`** (tổng hợp Lát 1–3 + Mobile `844×390`, `0` lỗi console/WebGL), đã re-verify `V7.4 Slice 3` sau polish đồ họa (`22.7s`).
- Đã kiểm tra trực quan: `v7_s3_marsh_wide.png`, `v7_s3_boss2_primal.png`, `v7_s3_spire_star.png`, `v7_s3_relics_modal.png`.
