# Kiểm chứng & Báo cáo QC — Lát 2: `slice-2-battle-capture-and-training`

- **Spec đối chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-2-battle-capture-and-training/spec.md)
- **Tasks đối chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-2-battle-capture-and-training/tasks.md)

## 1. Bảng Ca Kiểm Thử (`TC-S2-01` → `TC-S2-14`)

| Mã ca | AC | Loại | File Test | Nội dung kiểm chứng (gồm đúng / sai / biên) | Trạng thái |
|---|---|---|---|---|---|
| `TC-S2-01` | `AC-S2-01` | `unit` | `tests/unit/slice2-battle-progression.spec.ts` | Nạp 24 loài `#001..#024`, 28 chiêu 6 hệ, kiểm `creatures_sheet.png` (`512×96`), `atlas.json` và 100% đối xứng `vi`/`en`. | **PASS** |
| `TC-S2-02` | `AC-S2-01` | `unit` *(ca sai)* | `tests/unit/slice2-battle-progression.spec.ts` | `validateCreatureData` từ chối loài trùng `id`/`dexNumber`, `learnset.moveId` không tồn tại hoặc khóa dịch thiếu. | **PASS** |
| `TC-S2-03` | `AC-S2-02` | `unit` | `tests/unit/slice2-battle-progression.spec.ts` | Bảng tương khắc 6 hệ (`×1.5`, `×0.67`, `×1.25` Aether-vs-Aether), công thức HP/Stat Lv.1..30 & sát thương (`STAB`, `Timing`, `Held Item`, min `1`). | **PASS** |
| `TC-S2-04` | `AC-S2-03` | `unit` *(đúng & biên)* | `tests/unit/slice2-battle-progression.spec.ts` | `evaluateActionTiming` Attack & Guard (`Perfect`, `Good`, `Normal`) ở `Standard` vs `Relaxed` (`×1.6`, tự đỡ tối thiểu `Good`). | **PASS** |
| `TC-S2-05` | `AC-S2-04` | `unit` *(đúng & sai)* | `tests/unit/slice2-battle-progression.spec.ts` | `calculateCaptureProbability <= 0.98`; bắt thành công ở trận Wild; ném ngọc ở trận Trainer bị chặn không trừ ngọc/không mất lượt (`BR-04`). | **PASS** |
| `TC-S2-06` | `AC-S2-04` | `unit` *(biên)* | `tests/unit/slice2-battle-progression.spec.ts` | Khi đội đủ 4 Tinh Linh, bắt con thứ 5 tự động chuyển vào *Kho Tinh Linh (Box)* (`BR-02`) và cập nhật `AetherDex` `seen`/`caught`. | **PASS** |
| `TC-S2-07` | `AC-S2-05` | `unit` | `tests/unit/slice2-battle-progression.spec.ts` | Thắng trận cộng EXP (`×1.25` với `exp_share_ring`), lên cấp, học chiêu (giới hạn 4 chiêu) & tiến hóa `#001 pyrokit -> #002 flarevulp` ở Lv.15 + cập nhật `AetherDex`. | **PASS** |
| `TC-S2-08` | `AC-S2-05` | `unit` *(biên/thua)* | `tests/unit/slice2-battle-progression.spec.ts` | Khi cả đội 0 HP, kết quả `defeat_safe_retreat` giữ nguyên túi đồ/EXP, đưa về `lastHavenRespawn` và hồi 100% HP/Stamina (`BR-03`). | **PASS** |
| `TC-S2-09` | `AC-S2-06` | `unit` | `tests/unit/slice2-battle-progression.spec.ts` | Đi bộ trên ô `TALL_GRASS` (`x=32..36, y=5..8`) kích hoạt `wild_encounter` từ `encounterTable` của `starter_village`. | **PASS** |
| `TC-S2-10` | `AC-S2-03`..`06` | `integration` | `tests/unit/slice2-battle-progression.spec.ts` | `GameSessionController` vào trận từ `wild_encounter`, tung chiêu Action Command, hồi STA/Đòn cơ bản 0 STA, đổi `timingMode` trực tiếp, giữ `src/domain/**` thuần 100%. | **PASS** |
| `TC-S2-11` | `AC-S2-07` | `unit` | `tests/unit/slice2-battle-progression.spec.ts` | `RosterManager` đổi vị trí đội, chuyển Đội ↔ Kho (không cho rút hết 0 con), gắn/tháo Held Item, dùng dược phẩm hồi máu/hồi sinh. | **PASS** |
| `TC-S2-12` | `AC-S2-06`, `AC-S2-07` | `E2E Desktop` | `tests/e2e/slice2-battle-and-dex.spec.ts` | Chromium `1280×720`: đấu Action Command `Space`, bắt quái, xem Đội/Túi/AetherDex 24 loài, đổi `VI ↔ EN` (`0` console/page errors). | **PASS** |
| `TC-S2-13` | `AC-S2-06`, `AC-S2-07` | `E2E Mobile` | `tests/e2e/slice2-battle-and-dex.spec.ts` | Mobile Touch `390×844` & `844×390`: nút chiến đấu & `CĂN NHỊP!` (`>= 48px`), không tràn khung/chồng lấn, `0` console error. | **PASS** |
| `TC-S2-14` | `AC-S2-01`..`07` | `E2E Regression` | `tests/e2e/slice1-overworld.spec.ts` | Toàn bộ 3 suite Lát 1 tiếp tục đạt 100% không hồi quy sau khi hợp nhất Lát 2. | **PASS** |
| `TC-QA-S2-01..07` | `AC-S2-01..07` | `QA Edge Cases` | `tests/unit/qa-slice2-edge-cases.spec.ts` | `spdd-qa` độc lập: `atlas.json` 24 vùng, ca âm/biên HP/STA/Capture/Evolution Lv.15/Trainer multi-party/Box overflow/Safe Retreat. | **PASS** |

## 2. Kết Quả Kiểm Toán Độc Lập (`/validate`) & Sửa Lỗi Hậu Kiểm Toán
- **Lệnh kiểm chứng sau chỉnh sửa cuối cùng:**
  - `npm run typecheck`: `0` lỗi TypeScript.
  - `npm test` (Vitest): **14/14 files · 62/62 tests PASS**.
  - `npm run build` (Vite): Thành công (`dist/` bundle sạch).
  - `npm run test:e2e` (Playwright): **5/5 suites PASS (14.3s, 0 console/page errors)**.
- **Kiểm tra trực quan ảnh chụp màn hình:** `slice2_battle_desktop.png`, `slice2_dex_desktop.png`, `slice2_battle_mobile.png` đạt sắc nét Dual-Layer, thanh EXP/HP/STA rõ ràng, treeline Stardew đồng bộ và không che nút cảm ứng Mobile.
- **Tất cả 3 phát hiện `[HIGH]` & các điểm `[MEDIUM]` từ `spdd-reviewer` đã xử lý triệt để trước khi đóng Lát 2:**
  1. Cập nhật `AetherDex` `caught` ngay khi tiến hóa trong chiến đấu/thu phục.
  2. Chống soft-lock cạn Thể Lực (`+3 STA/lượt` + `Đòn Cơ Bản 0 STA`).
  3. Chuẩn hóa mọi nút cảm ứng trong Menu & Battle (`>= 48×48 CSS px`), thêm EXP khi thu phục, thanh `EXP`, `heal_self` cho chiêu `special`, cập nhật `timingMode` trực tiếp giữa trận, chọn đồng đội mục tiêu trong Túi đồ/Hồi sinh và khóa `Tab` khi đang thoại.
