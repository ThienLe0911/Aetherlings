# Kiểm chứng & Báo cáo QC — Lát 3: `slice-3-save-state-and-rest-havens`

- **Spec đối chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-3-save-state-and-rest-havens/spec.md)
- **Tasks đối chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-3-save-state-and-rest-havens/tasks.md)

## 1. Bảng Ca Kiểm Thử (`TC-S3-01` → `TC-S3-12`)

| Mã ca | AC | Loại | File Test | Nội dung kiểm chứng (gồm đúng / sai / biên) | Trạng thái |
|---|---|---|---|---|---|
| `TC-S3-01` | `AC-S3-01` | `unit` | `tests/unit/slice3-save-haven-shop.spec.ts` | Serialize & parse `SaveDataV1` đúng `schemaVersion: 1`, `expansionHooks`, `party`, `box`, `dex`, `inventory`, `worldState`, `lastHavenRespawn`. | **PASS** |
| `TC-S3-02` | `AC-S3-01` | `unit` *(ca sai/biên)* | `tests/unit/slice3-save-haven-shop.spec.ts` | `validateSaveDataV1` / `importFromJson` từ chối JSON lỗi cú pháp, sai `schemaVersion`, `party` rỗng/quá 4, thiếu volume/respawn, `stamina: NaN` hoặc `coins < 0` và giữ nguyên state hiện tại (`BR-06`). | **PASS** |
| `TC-S3-03` | `AC-S3-02` | `unit` | `tests/unit/slice3-save-haven-shop.spec.ts` | Tương tác `rest_bench` / `rest_campfire` phát `haven_rested`, hồi 100% HP/Stamina/status toàn đội & cập nhật `lastHavenRespawn`. | **PASS** |
| `TC-S3-04` | `AC-S3-02` | `integration` | `tests/unit/slice3-save-haven-shop.spec.ts` | Nghỉ tại Khoảng Nghỉ tự động kích hoạt Auto-save vào `SaveStorageService` kèm hạt sáng & `sfx_heal_haven`. | **PASS** |
| `TC-S3-05` | `AC-S3-03` | `unit` | `tests/unit/slice3-save-haven-shop.spec.ts` | `buyShopItem` trừ đúng `buyPrice * qty` và cộng vật phẩm; `sellShopItem` cộng đúng `sellPrice * qty` và trừ túi đồ. | **PASS** |
| `TC-S3-06` | `AC-S3-03` | `unit` *(ca sai)* | `tests/unit/slice3-save-haven-shop.spec.ts` | Từ chối mua khi thiếu Xu hoặc `qty <= 0`; từ chối bán `key_item` hoặc vượt số lượng sở hữu (không làm âm Xu/túi). | **PASS** |
| `TC-S3-07` | `AC-S3-01` | `integration` | `tests/unit/slice3-save-haven-shop.spec.ts` | `GameSessionController` lưu vào Slot 1..3, thay đổi state rồi tải lại từ Slot 1 và Export/Import JSON khôi phục y hệt + pure domain guard. | **PASS** |
| `TC-S3-08` | `AC-S3-01` | `unit` *(biên)* | `tests/unit/slice3-save-haven-shop.spec.ts` | Đảm bảo `expansionHooks` và `worldState` được bảo toàn trọn vẹn qua vòng đời Save/Load. | **PASS** |
| `TC-S3-09` | `AC-S3-03` | `unit` | `tests/unit/slice3-save-haven-shop.spec.ts` | Kiểm tra khóa dịch VI/EN đối xứng cho Lưu/Tải, Khoảng Nghỉ và Cửa Hàng + `npc_merchant_lan` tọa độ hợp lệ `(15, 19)` trên `starter_village`. | **PASS** |
| `TC-S3-10` | `AC-S3-01..04` | `E2E Desktop` | `tests/e2e/slice3-save-shop-haven.spec.ts` | Chromium `1280×720`: nghỉ ở Ghế/Lửa Trại (Auto-save), mua `honey_berry` (60 Xu) & bán lại (+30 Xu), lưu Slot 1, `page.reload()`, bấm *Tiếp Tục* phục hồi đúng `60 Xu`, Import JSON hợp lệ & từ chối JSON hỏng (`0` errors). | **PASS** |
| `TC-S3-11` | `AC-S3-03`, `04` | `E2E Mobile` | `tests/e2e/slice3-save-shop-haven.spec.ts` | Mobile `390×844` & `844×390`: mở Modal Lưu & Cửa Hàng nút `>= 48px`, không tràn khung/lỗi console. | **PASS** |
| `TC-S3-12` | `AC-S3-01..04` | `E2E Regression` | `tests/e2e/slice1-overworld.spec.ts`, `tests/e2e/slice2-battle-and-dex.spec.ts` | Toàn bộ E2E Lát 1 & Lát 2 đạt 100% không hồi quy. | **PASS** |
| `TC-QA-S3-01..05` | `AC-S3-01..04` | `QA Edge Cases` | `tests/unit/qa-slice3-edge-cases.spec.ts` | `spdd-qa` độc lập: `NaN`/âm/biên HP/Level/Locale/Inventory, cô lập 3 slot + auto, Rest Haven khi ngất/status, Shop nhiều lượt, khóa Overworld khi mở Modal. | **PASS** |

## 2. Kết Quả Kiểm Toán Độc Lập (`/validate`) & Sửa Lỗi Hậu Kiểm Toán
- **Lệnh kiểm chứng sau chỉnh sửa cuối cùng:**
  - `npm run typecheck`: `0` lỗi TypeScript.
  - `npm test` (Vitest): **16/16 files · 72/72 tests PASS**.
  - `npm run build` (Vite): Thành công (`dist/`).
  - `npm run test:e2e` (Playwright): **7/7 suites PASS (16.7s, 0 console/page errors)**.
- **Các phát hiện `[HIGH]` & `[MEDIUM]` từ `spdd-reviewer` đã xử lý triệt để:**
  1. Siết chặt `validateSaveDataV1` (`settings.{bgmVolume,sfxVolume}`, `player.lastHavenRespawn`, `Number.isFinite` & biên `creature` / `worldState` / `expansionHooks`).
  2. Bảo toàn `playerName`, `shrineSeals`, `defeatedTrainers`, `activeQuestIds`, `completedQuestIds` qua roundtrip Save/Load.
  3. Chuẩn hóa mọi nút cảm ứng mới (`btn-title-continue`, `btn-title-import`, `btn-hud-save`) `>= 48px`, thêm hạt sáng `haven_rested`, và sửa `TC-S3-10` kiểm chứng mua & bán thật sự.
