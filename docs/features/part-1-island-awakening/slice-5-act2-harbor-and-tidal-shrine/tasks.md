> Status: Validated (2026-12-15) — Delegated by Owner

# Tasks Lát 5 — Chương 2: Thị Trấn Cảng Biển, Bờ Đá Ven Biển & Đền Thủy Triều (`slice-5-act2-harbor-and-tidal-shrine`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-5-act2-harbor-and-tidal-shrine/spec.md)

---

## Danh sách Task

- [x] **T5.1 — Thiết kế TDD Test Suite cho Chương 2 (`tests/unit/slice5-act2-harbor-tidal.spec.ts`)**
  - Bao phủ: kiểm định 8 bản đồ + portal 2 chiều, cổng `sylvan_shrine -> harbor_town`, giải đố 3 trụ (`unlockWhenAllFlags`), Side Quests (`sq_01_harbor_tea`, `sq_02_relic_collector`, `sq_03_dex_10`), Boss Marina (`tidal_seal`), Save/Load giữ nguyên trạng thái Chương 2.
  - Độc lập, chạy trước để xác nhận **ĐỎ**.

- [x] **T5.2 — Dữ liệu Vật phẩm, Nhiệm vụ & 3 Bản đồ Chương 2 (`harbor_town`, `cliffside_coast`, `tidal_grotto_shrine`)**
  - Cập nhật `src/data/items.config.json` (`dew_tea_leaf`, `tidal_seal`), `src/data/quests.config.json` (`mq_04`, `mq_05`, `sq_01..sq_03`), `src/i18n/{vi,en}.json`.
  - Tạo `scripts/generate-act2-maps.ts` cập nhật `sylvan_shrine.map.json` (thêm cổng Đông `shrine_to_harbor`) và sinh 3 map mới + `map-items.config.json`.
  - Cập nhật `src/domain/mapRegistry.ts` (`loadPart1WorldBundle()` dùng chung cho cả Phần 1, giữ tương thích `loadAct1WorldBundle()`).

- [x] **T5.3 — Logic Giải đố Đa Công Tắc & Nhiệm vụ Phụ thuần Domain (`overworldSim.ts`, `questEngine.ts`, `gameSession.ts`)**
  - Mở rộng `src/domain/types.ts`, `overworldSim.ts` (`unlockWhenAllFlags` trên `floor_switch` / `loadMap`, `sideQuestConfig` + `evaluateNpcSideQuest`), `questEngine.ts` (`sync` active main + side quests).
  - Nối `GameSessionController` đọc `loadPart1WorldBundle()`, cấp Dex count cho tương tác `sideQuestConfig`, đồng bộ `shrineSeals` (`tidal_seal`), Toast & Auto-save.

- [x] **T5.4 — Hiệu ứng Gió Biển (`sea_breeze`), Ánh sáng Hoàng Hôn / Hang Pha Lê (`golden_dusk` / `crystal_glow`)**
  - Mở rộng `src/engine/particles.ts` (`sea_breeze`) và `src/engine/renderer.ts` (overlay `golden_dusk` & `crystal_glow` nhẹ ở HD pass + bảng màu hang động `cavern`).

- [x] **T5.5 — Kiểm chứng E2E Playwright Desktop & Mobile (`tests/e2e/slice5-act2-shrine.spec.ts`)**
  - Xác nhận đi qua Cổng Đông *Đền Thảo Mộc* → *Thị Trấn Cảng Biển* → Ghế nghỉ → làm Quán Trà (`sq_01`) → `cliffside_coast` → `tidal_grotto_shrine` dẫm 3 trụ mở cầu → hạ Thủy Sư Hải (Marina) nhận `tidal_seal` + reload giữ nguyên map/seal + chụp screenshot thị giác.
