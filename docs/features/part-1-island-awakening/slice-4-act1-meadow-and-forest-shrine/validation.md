# Kiểm chứng & Báo cáo QC — Lát 4: `slice-4-act1-meadow-and-forest-shrine`

- **Spec đối chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-4-act1-meadow-and-forest-shrine/spec.md)
- **Tasks đối chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-4-act1-meadow-and-forest-shrine/tasks.md)

## 1. Bảng Ca Kiểm Thử (`TC-S4-01` → `TC-S4-11`)

| Mã ca | AC | Loại | File Test | Nội dung kiểm chứng (gồm đúng / sai / biên) | Trạng thái |
|---|---|---|---|---|---|
| `TC-S4-01` | `AC-S4-01` | `unit` | `tests/unit/slice4-act1-journey.spec.ts` | `MapRegistry` nạp & validate 5 bản đồ Chương 1, mọi ô nguồn/đích portal, critter và `mapItems` đều hợp lệ `WALKABLE`. | **PASS** |
| `TC-S4-02` | `AC-S4-01` | `unit` | `tests/unit/slice4-act1-journey.spec.ts` | Kiểm tra đối xứng khóa dịch VI/EN toàn bộ 5 bản đồ, nhiệm vụ, Huấn Luyện Viên và hội thoại Chương 1. | **PASS** |
| `TC-S4-03` | `AC-S4-01` | `unit` | `tests/unit/slice4-act1-journey.spec.ts` | Đi vào portal khi thiếu `requiredFlag` bị chặn (`portal_blocked`); khi đủ cờ phát `portal_triggered` kèm đích chính xác. | **PASS** |
| `TC-S4-04` | `AC-S4-03` | `unit` | `tests/unit/slice4-act1-journey.spec.ts` | Dẫm `floor_switch` ở `glowshroom_woods` mở các ô cầu `unlockTiles` sang `WALKABLE`, đặt cờ và giữ nguyên trạng thái mở khi `switchMap` / load `SaveDataV1`. | **PASS** |
| `TC-S4-05` | `AC-S4-04` | `unit` | `tests/unit/slice4-act1-journey.spec.ts` | `QuestTracker` tiến dần từ `mq_01_first_partner` → `mq_02_meadow_and_woods` → `mq_03_sylvan_shrine` theo các `worldFlags`. | **PASS** |
| `TC-S4-06` | `AC-S4-02` | `integration` | `tests/unit/slice4-act1-journey.spec.ts` | Chọn Starter (`aquafin`/`pyrokit`/`verdapaw`) đặt đồng đội đầu tiên, tặng `5 aether_orb`, mở `flag_chosen_starter` và chuyển mượt sang `emerald_meadow`. | **PASS** |
| `TC-S4-07` | `AC-S4-04` | `integration` | `tests/unit/slice4-act1-journey.spec.ts` | Tương tác **Thủ Lĩnh Lý (Sylva)** khởi tạo trận Trainer 3 quái Lv.9–11 (`BR-04` chặn bắt/chạy); thắng nhận `sylvan_seal` + `flag_badge_forest` + Auto-save; tương tác lại chỉ chúc mừng. | **PASS** |
| `TC-S4-08` | `AC-S4-01`, `03` | `integration` | `tests/unit/slice4-act1-journey.spec.ts` | Lưu/khôi phục `SaveDataV1` ở bản đồ khác `starter_village` (`sylvan_shrine`) giữ nguyên `mapId`, tọa độ, cầu đã mở, `defeatedTrainers` & thuần `src/domain/**`. | **PASS** |
| `TC-S4-09` | `AC-S4-02..05` | `E2E Desktop` | `tests/e2e/slice4-act1-shrine.spec.ts` | Chromium `1280×720`: Chọn Starter → qua Cổng Đông vào *Đồng Cỏ Gió Xanh* → tới *Rừng Nấm Phát Quang* dẫm công tắc mở cầu → thắng *Sylva* tại *Đền Thảo Mộc* nhận Ấn Thảo Mộc + `page.reload()` giữ nguyên map/seal (`0` errors). | **PASS** |
| `TC-S4-10` | `AC-S4-02`, `05` | `E2E Mobile` | `tests/e2e/slice4-act1-shrine.spec.ts` | Mobile `390×844` & `844×390`: chọn Starter trên `StarterModalView` (`>= 48px`), không tràn khung/console error. | **PASS** |
| `TC-S4-11` | `AC-S4-01..05` | `E2E Regression` | `tests/e2e/slice{1,2,3}*.spec.ts` | Toàn bộ suite Lát 1–3 đạt 100% không hồi quy (**9/9 E2E PASS**). | **PASS** |
| `TC-QA-S4-01..06` | `AC-S4-01..04` | `QA Edge Cases` | `tests/unit/qa-slice4-edge-cases.spec.ts` | `spdd-qa` độc lập: 3 Starter không cộng trùng ngọc, tái tương tác Sylva mở thoại chúc mừng, `defeat_safe_retreat` về `traveler_campfire`, đi-về 2 chiều toàn bộ 8 portal, khóa Overworld khi mở StarterModal & Giáo sư Linh kích hoạt Starter Ceremony sau hội thoại. | **PASS** |

## 2. Kết Quả Kiểm Toán Độc Lập (`/validate`) & Sửa Lỗi Hậu Kiểm Toán
- **Lệnh kiểm chứng sau chỉnh sửa cuối cùng:**
  - `npm run typecheck`: `0` lỗi TypeScript.
  - `npm test` (Vitest): **18/18 files · 82/82 tests PASS**.
  - `npm run build` (Vite): Thành công (`dist/`).
  - `npm run test:e2e` (Playwright): **9/9 suites PASS (17.7s, 0 console/page errors)**.
- **Các điểm xử lý từ `spdd-reviewer` & `spdd-qa`:**
  1. `npc_prof_linh` (`starterCeremony: true`) tự động mở `StarterCeremonyModal` sau khi đọc xong thoại lần đầu mà vẫn giữ 100% tương thích Lát 1 (`TC-QA-S4-06` **PASS**).
  2. `MapRegistry.validateWorldMapsBundle` kiểm tra toàn bộ ô nguồn/đích portal, `defeatedDialogueKeys`, `ambientCritters`, `mapItems`.
  3. Di chuyển `ambientCritters` ra khỏi `TALL_GRASS` lên ô `WALKABLE`; bật hạt `fireflies` + ánh sáng `bioluminescent` ở Rừng Nấm; cập nhật `replaceStarterDex`, banner chặn rút lui ở `BattleView` và `syncQuestsFromFlags()` ngay lúc khởi tạo.
