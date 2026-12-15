> Status: Validated (2026-12-15)

# Validation Plan & Results — Lát 9 (`slice-9-living-sanctuary-and-campfire-cooking`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-9-living-sanctuary-and-campfire-cooking/spec.md)
- **Tasks dẫn chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-9-living-sanctuary-and-campfire-cooking/tasks.md)

---

## Bảng Ca Kiểm Thử (Test Cases)

| Mã Ca | AC | Điều kiện / Input | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| **TC-S9-01** | AC-S9-01 | Kiểm tra `loadCaretakerWorldBundle()`, `loadPart1WorldBundle()` & `loadAct1WorldBundle()` | Caretaker bundle đạt 12 map hợp lệ; Part1 (11) & Act1 (5) giữ nguyên không đổi | **PASS** (`slice9-sanctuary-teleport-cooking.spec.ts`, `qa-slice9-edge-cases.spec.ts`) |
| **TC-S9-02** | AC-S9-02 | Gọi `teleportToSanctuary()` từ Safe Haven & Wild map; gọi `returnFromSanctuary()` | Safe Haven lưu đúng `returnWaystone` và dịch chuyển 2 chiều chính xác; Wild map bị từ chối | **PASS** (`slice9-sanctuary-teleport-cooking.spec.ts`, `qa-slice9-edge-cases.spec.ts`) |
| **TC-S9-03** | AC-S9-03 | `plantSeed`, `waterPlot`, `advanceGardenProgress` với Box chứa `water`/`fire`/`grass`; `cookRecipe` | `water` giữ ẩm 100%, `fire` tăng tốc +35%, `grass` +1 sản lượng, tự thu hoạch vào `harvestBasket`, không héo; Nấu ăn trừ đúng nguyên liệu & cấp/tiêu thụ buff | **PASS** (`slice9-sanctuary-teleport-cooking.spec.ts`, `qa-slice9-edge-cases.spec.ts`) |
| **TC-S9-04** | AC-S9-04 | Kiểm tra `GardenModalView`, `CookingModalView`, `btn-hud-sanctuary`, `WorldRenderer` & `vi/en.json` | XSS-safe, nút `>= 48×48px`, mobile không tràn ngang, VI/EN đối xứng | **PASS** (đã fix `restore_stamina`, collision vườn & ánh sáng lửa trại) |
| **TC-S9-05** | AC-S9-05 | Playwright E2E Desktop `1280×720` & Mobile `390×844` / `844×390` | Dịch chuyển Vườn -> Trồng/Thu hoạch -> Nấu ăn -> Quay lại -> Reload giữ nguyên, `0` console error | **PASS** (`slice9-sanctuary-cooking.spec.ts`: `2/2` pass; full E2E `19/19` pass) |

---

## Tổng kết Kiểm chứng Độc lập (2026-12-15)
- `npm run typecheck`: **PASS** (`0` lỗi).
- `npm test`: **PASS** (`28/28` test files, `132/132` tests, gồm `tests/unit/qa-slice9-edge-cases.spec.ts` `6/6` tests).
- `npm run build`: **PASS** (`tsc --noEmit && vite build`).
- `npm run test:e2e`: **PASS** (`19/19` tests — Desktop `1280×720` & Mobile `390×844` / `844×390`, `0` console/page error).
- `spdd-reviewer`: **0 BLOCKER** (1 HIGH `restore_stamina` và 3 MEDIUM về `activeMealBuff`, collision vật thể vườn, ẩn nút "Dùng" hạt giống trong Túi đã được sửa sạch và kiểm chứng lại).
- **Ca kiểm tay (Manual trên thiết bị thật):** Kiểm tra thao tác chạm thực tế các nút trong `GardenModalView`, `CookingModalView`, `btn-hud-sanctuary` trên điện thoại thật và âm thanh Web Audio SFX khi trồng/tưới/nấu ăn/dịch chuyển.
