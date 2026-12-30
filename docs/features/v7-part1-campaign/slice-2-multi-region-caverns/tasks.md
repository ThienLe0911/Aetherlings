> Status: Validated (2026-12-30 — V7.3)

# Tasks — Lát 2: Engine Đa Vùng, Hang Nấm Phát Quang & Boss #1

- [x] **T1:** Cập nhật types (`explorationTypes.ts`) & `saveSystem.ts` (`V7_ABILITY_META`, mô tả vùng 2).
- [x] **T2:** Tạo `src/v4/domain/regionCatalog.ts` định nghĩa blueprint `ancient_canopy` (tương thích 100%) và `fungal_caverns` (2 Đền, 3 Mảnh Hồn, 3 Ấn, 3 Bia Ký Ức, 2 vực sâu, quái mới, Boss #1, cổng chuyển vùng).
- [x] **T3:** Nâng cấp `src/v4/domain/explorationSim.ts`: chuyển vùng `createRegionStateFromSave`, AI `spore_stalker`/`cavern_bat`/`boss_root_warden` (2 pha), kỹ năng `shadow_dash`, đạn quái & cổng chuyển vùng.
- [x] **T4:** Nâng cấp `forestAudio.ts` (`setRegionMood`) và `oriWorldRenderer.ts` (`regionGroup`, `rebuildRegion`, theme Hang Nấm, quái nấm/dơi vẽ tay/Boss aura, cổng chuyển vùng, afterimage `shadow_dash`).
- [x] **T5:** Nâng cấp `v4ExplorationController.ts` & `v4.css`: hiệu ứng chuyển vùng fade veil, thanh máu Boss (`v7-boss-hud`), dịch chuyển nhanh vùng trong Modal `[Tab]`, hàng Kỹ Năng Cổ Ngữ.
- [x] **T6:** Viết unit test `tests/unit/v7-slice2-caverns-boss.spec.ts`, mở rộng E2E `tests/e2e/v4-ori-exploration.spec.ts`, kiểm chứng hình ảnh trực quan, cập nhật `validation.md`, build & deploy GitHub Pages.
