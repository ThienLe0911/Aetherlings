> Status: Validated (2026-12-15)

# Spec Lát 9 — Vườn Căn Cứ Tự Chăm, Dịch Chuyển 2 Chiều & Nấu Ăn Lửa Trại (`slice-9-living-sanctuary-and-campfire-cooking`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **ADR dẫn chiếu:** [005-island-caretaker-exploration-sanctuary.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/decisions/005-island-caretaker-exploration-sanctuary.md)

---

## 1. Goal
Xây dựng **Khu Vườn Căn Cứ Sống (`sanctuary_garden`)** với cơ chế **Đá Dịch Chuyển 2 Chiều (Waystone)** từ mọi Điểm Nghỉ An Toàn (`isSafeHaven`), **8 ô đất trồng cây được Tinh Linh trong Box tự động chăm sóc** khi người chơi đi thám hiểm (cây không bao giờ chết héo), và **Nấu Ăn Lửa Trại (Campfire Cooking)** để tạo món ăn hồi phục và buff cho Đội Tinh Linh.

---

## 2. Business Context & Scope

### Functional Requirements
- **FR-S9-01 (Bản đồ `sanctuary_garden` & `loadCaretakerWorldBundle()`):**
  - Sinh map `src/data/maps/sanctuary_garden.map.json` (`26×20`, `isSafeHaven: true`, không portal cố định gây vòng lặp, có `8` ô `GARDEN_SOIL (9)` xếp gọn, rào gỗ/đèn lồng/suối nước ấm, hợp lệ mọi quy tắc `TileId` và `ambientCritters`).
  - Giữ nguyên `loadAct1WorldBundle()` (`5` map) và `loadPart1WorldBundle()` (`11` map); thêm `loadCaretakerWorldBundle()` (`12` map gồm `sanctuary_garden`) cho `GameSessionController`.
  - Mở rộng `MapInteractiveObject['type']` thêm `'garden_board' | 'cooking_fire' | 'waystone' | 'memory_echo'` (kèm `memoryId?: string`).
- **FR-S9-02 (Dịch chuyển 2 chiều Waystone):**
  - Tại mọi map `isSafeHaven === true` (ngoài `sanctuary_garden`), người chơi có thể kích hoạt `teleportToSanctuary()` qua nút HUD `btn-hud-sanctuary` hoặc tương tác Waystone: lưu chính xác `{ mapId, x, y, facing }` vào `caretakerState.returnWaystone` rồi đưa người chơi tới `sanctuary_garden`.
  - Từ `sanctuary_garden`, nhấn `btn-hud-sanctuary` (`↩ Quay Lại`) hoặc tương tác `sanctuary_waystone` gọi `returnFromSanctuary()` để trở về đúng tọa độ `returnWaystone` (fallback `starter_village` nếu null) và xóa `returnWaystone`.
  - Trên các map hoang dã (`!isSafeHaven`), `teleportToSanctuary()` bị từ chối sạch (không mất state).
- **FR-S9-03 (Vườn Căn Cứ & Tự Chăm bởi Tinh Linh trong Box — `src/domain/sanctuaryGarden.ts`):**
  - `6` hạt giống / nông sản đặc sản vùng miền trong `src/data/crops-and-recipes.config.json`: `meadow_berry_seed` -> `meadow_berry`, `glow_shroom_spore` -> `glow_shroom`, `harbor_tea_seed` -> `harbor_tea_leaf`, `coast_mint_seed` -> `coast_mint`, `hotspring_herb_seed` -> `hotspring_herb`, `astral_lotus_seed` -> `astral_lotus`.
  - Các hành động thuần: `plantSeed()`, `waterPlot()`, `harvestPlot()`, `collectHarvestBasket()`, `advanceGardenProgress(state, steps, boxCreatures, speciesCatalog)`.
  - Cơ chế Tự Chăm không héo:
    - Cây không bao giờ héo/chết (`growthPct` giữ `0..100`).
    - Nếu trong `boxCreatures` có Tinh Linh hệ `'water'`: giữ toàn bộ ô đang trồng ở trạng thái `watered: true`.
    - Nếu có hệ `'fire'`: tăng tốc độ lớn `+35%`.
    - Nếu có hệ `'grass'`: tăng `+1` sản lượng thu hoạch (cộng dồn vào `harvestCrop` và auto-harvest).
    - Khi có ít nhất `1` Tinh Linh trong Box (`boxCreatures.length >= 1`) và ô đạt `100%`: tự động thu hoạch vào `harvestBasket`, làm trống ô (hoặc sẵn sàng trồng tiếp) để người chơi nhận chỉ bằng 1 chạm khi về Vườn.
- **FR-S9-04 (Nấu Ăn Lửa Trại — `src/domain/cookingSystem.ts`):**
  - `6` công thức nấu ăn trong `src/data/crops-and-recipes.config.json` dùng nông sản/vật phẩm làm nguyên liệu: hồi HP/STA toàn Đội hoặc kích hoạt `activeMealBuff` (`bond_boost` / `guard_boost` / `exp_boost` / `stamina_regen`).
- **FR-S9-05 (Giao diện `GardenModalView`, `CookingModalView`, `HudView`, `WorldRenderer` & i18n):**
  - `GardenModalView` (`src/ui/gardenModal.ts`, `data-testid="garden-modal"`): DOM API thuần XSS-safe (`createElement` + `textContent`), nút `>= 48×48px` (`btn-collect-basket`, `btn-plant-<idx>`, `btn-water-<idx>`, `btn-harvest-<idx>`, `btn-garden-close`).
  - `CookingModalView` (`src/ui/cookingModal.ts`, `data-testid="cooking-modal"`): DOM API thuần XSS-safe, nút `>= 48×48px` (`btn-cook-<recipeId>`, `btn-cooking-close`).
  - `HudView`: nút gọn `btn-hud-sanctuary` chỉ hiện ở Safe Haven / `sanctuary_garden`, đảm bảo Mobile `390×844` & `844×390` không tràn ngang (`scrollWidth <= innerWidth`).
  - `WorldRenderer`: vẽ `GARDEN_SOIL (9)` theo 3 giai đoạn lớn (`0-39%`, `40-99%`, `100%`), vẽ Tinh Linh trong `roster.box` dạo chơi trong `sanctuary_garden`, và icon pixel cho `garden_board`, `cooking_fire`, `waystone` (Zero-GC, integer 1:1).

### Business Rules
- **BR-01:** `src/domain/sanctuaryGarden.ts` & `src/domain/cookingSystem.ts` thuần 100% TypeScript.
- **BR-02:** Bảo toàn 100% `loadAct1WorldBundle()` (`5` map), `loadPart1WorldBundle()` (`11` map), và tương thích ngược `SaveDataV1`.

### Permissions & Integrations
- Tương thích `SaveDataV1.caretakerState` (`gardenPlots`, `harvestBasket`, `returnWaystone`, `activeMealBuff`).

### Non Functional Requirements
- XSS-safe 100%, nút chạm `>= 48×48px`, mobile không tràn ngang, `60fps` Zero-GC.

---

## 3. Acceptance Criteria
- **AC-S9-01:** `loadCaretakerWorldBundle()` tải đủ `12` map hợp lệ qua `validateWorldMapsBundle`; `loadAct1WorldBundle()` (`5` map) & `loadPart1WorldBundle()` (`11` map) giữ nguyên.
- **AC-S9-02:** Dịch chuyển 2 chiều Waystone từ Safe Haven sang `sanctuary_garden` và quay lại đúng `returnWaystone` (bị từ chối trên map hoang dã); lưu bền vững qua Save/Load.
- **AC-S9-03:** Trồng/tưới/thu hoạch 8 ô vườn; Tinh Linh trong Box tự động chăm (`water`, `fire`, `grass`, auto-harvest vào `harvestBasket`, không héo); Nấu Ăn Lửa Trại trừ đúng nguyên liệu và áp dụng hồi phục/`activeMealBuff`.
- **AC-S9-04:** `GardenModalView`, `CookingModalView`, `HudView` & `WorldRenderer` hoạt động mượt, XSS-safe, VI/EN đối xứng 100%, nút `>= 48×48px`, mobile không tràn ngang.
- **AC-S9-05:** Playwright E2E Desktop (`1280×720`) & Mobile (`390×844`) kiểm chứng Dịch chuyển 2 chiều, Trồng/Thu hoạch Vườn, Nấu ăn Lửa trại, Reload giữ nguyên state, `0` console error.

## Out Of Scope
- Nhật ký Giấc Ngủ Của Đảo (`memory_echo`), Đồng hồ Ngày/Đêm & Trận Trùm 2 Pha (thuộc Lát 10).
