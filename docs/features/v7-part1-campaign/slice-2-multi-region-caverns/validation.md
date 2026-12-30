# Validation — Lát 2: Engine Đa Vùng, Hang Nấm Phát Quang & Boss #1

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-S2-01 | AC-1 | Chuyển từ `ancient_canopy` sang `fungal_caverns` qua cổng hoặc `createRegionStateFromSave` | Bảo toàn `essence`, `upgrades`, `collectedShards`, `discoveredLore`, `defeatedBosses`, `unlockedAbilities`; thêm `fungal_caverns` vào `unlockedRegions` | Unit/E2E | PASS (`v7-slice2-caverns-boss.spec.ts`, `v4-ori-exploration.spec.ts`) |
| TC-S2-02 | AC-2 | Khởi tạo `buildRegionBlueprint('fungal_caverns')` | Có 2 Đền, 3 Mảnh Hồn mới, 3 Ấn, 3 Bia Ký Ức, 2 vực sâu `y = -4.5m`, tường gai phá bởi `knight` | Unit | PASS (`v7-slice2-caverns-boss.spec.ts`) |
| TC-S2-03 | AC-3 | Tiến gần `spore_stalker` và `cavern_bat` | `spore_stalker` bắn đạn `enemy_spore`; `cavern_bat` giữ độ cao lượn sóng và lao xuống tấn công | Unit | PASS (`v7-slice2-caverns-boss.spec.ts`) |
| TC-S2-04 | AC-4 | Bước vào đấu trường Boss khi cổng mở, gây sát thương xuống ≤ 50% HP | `activeBossId === 'boss_root_warden'`, `v7-boss-hud` hiển thị, `bossPhase` chuyển sang `2`, bắn 3 tia tỏa quạt | Unit/E2E | PASS (`v7_s2_boss_arena.png`) |
| TC-S2-05 | AC-5 | Hạ `boss_root_warden` và dùng `triggerV4Dash` xuyên quái | `+140` Tinh Hoa, `defeatedBosses` có `boss_root_warden`, mở `shadow_dash` & `misty_marsh`, lướt xuyên gây sát thương | Unit/E2E | PASS (`v7-slice2-caverns-boss.spec.ts`, `v4-ori-exploration.spec.ts`) |
| TC-S2-06 | AC-6 | `setRegionMood('fungal_caverns')`, E2E chụp `v7_s2_caverns_wide.png`, `v7_s2_boss_arena.png`, `v7_s2_map_fast_travel.png`, reload | Không throw headless; `0` lỗi console/WebGL; `0` tràn lề mobile; persist qua reload | Unit/E2E/Visual | PASS (đã polish sprite quái nấm/dơi & chiều cao Modal `[Tab]`) |

## Tổng kết kiểm chứng V7.3 (2026-12-30)
- `npx tsc --noEmit`: `0` lỗi.
- `npm test`: **`38/38` file test, `204/204 PASS`** (gồm `6/6` ca mới Lát 2 + toàn bộ `198` ca nền).
- `npm run build`: hoàn tất sạch (`968ms`).
- Playwright E2E (`tests/e2e/v4-ori-exploration.spec.ts`): **`3/3 PASS`** (`1.1m`, `0` lỗi console/pageerror/WebGL).
- Đã kiểm tra trực quan: `v7_s2_caverns_wide.png`, `v7_s2_boss_arena.png`, `v7_s2_map_fast_travel.png`, `v4_wide_exploration.png`.
