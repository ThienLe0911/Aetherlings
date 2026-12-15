> Status: Validated (2026-12-15)

# Tasks Lát 9 — Vườn Căn Cứ Tự Chăm, Dịch Chuyển 2 Chiều & Nấu Ăn Lửa Trại (`slice-9-living-sanctuary-and-campfire-cooking`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-9-living-sanctuary-and-campfire-cooking/spec.md)

---

## Danh sách Task

- [x] **T9.1 — Thiết kế TDD Unit Tests Lát 9 (`tests/unit/slice9-sanctuary-teleport-cooking.spec.ts`)**
  - Bao phủ `loadCaretakerWorldBundle()`, `sanctuaryGarden` (plant/water/harvest/auto-care by box elements/no-wilt), `cookingSystem` (recipes/buffs), dịch chuyển 2 chiều Waystone & Save/Load.

- [x] **T9.2 — Dữ liệu `crops-and-recipes.config.json`, `items.config.json`, `map-items.config.json`, `shopSystem.ts` & sinh map `sanctuary_garden.map.json`**
  - Chạy `scripts/generate-sanctuary-map.ts`, cập nhật `mapRegistry.ts` với `loadCaretakerWorldBundle()`.

- [x] **T9.3 — Domain thuần `src/domain/sanctuaryGarden.ts`, `src/domain/cookingSystem.ts` & `src/domain/types.ts`**
  - Tách 100% logic khỏi DOM/UI.

- [x] **T9.4 — Tích hợp `GameSessionController`, `OverworldSimulation`, `WorldRenderer`, `GardenModalView`, `CookingModalView`, `HudView`, `main.ts` & i18n VI/EN**
  - Giao diện XSS-safe, nút `>= 48×48px`, mobile không tràn ngang, tiêu thụ đầy đủ 4 `activeMealBuff` (`bond_boost`, `guard_boost`, `exp_boost`, `stamina_regen`).

- [x] **T9.5 — Kiểm chứng E2E Playwright (`tests/e2e/slice9-sanctuary-cooking.spec.ts`) & Ảnh chụp thị giác**
  - Desktop & Mobile `390×844` / `844×390`, `0` console error, không hồi quy Lát 1–8.
