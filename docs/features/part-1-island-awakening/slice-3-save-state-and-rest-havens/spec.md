> Status: Validated (2026-12-15) — Delegated by Owner

# Spec Lát 3 — Lưu State (Slots + Export/Import JSON), Khoảng Nghỉ Lửa Trại & Cửa Hàng (`slice-3-save-state-and-rest-havens`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md) *(áp dụng `BR-01`, `BR-03`, `BR-06`, `BR-07`)*
- **Kiến trúc & Schema dẫn chiếu:** [architecture.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/architecture.md) · [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md) *(`SaveDataV1` §5)*

---

## 1. Goal
Hoàn thiện hệ thống **Lưu / Khôi phục State bền vững & Đa thiết bị** (`Auto-save`, `3 Slot lưu tay`, **Xuất / Nhập file `.json`** hợp chuẩn `schemaVersion: 1` có kiểm tra chống hỏng dữ liệu), cơ chế **Khoảng Nghỉ Lửa Trại / Ghế Nghỉ (`Rest Haven`)** hồi phục 100% đội hình + đặt mốc hồi sinh `lastHavenRespawn`, và **Cửa Hàng Làng (`Shop`)** cho phép mua/bán Ngọc Aether, Dược phẩm và Bùa cầm bằng Xu kiếm được trước khi mở rộng sang 10 bản đồ ở Lát 4–6.

---

## 2. Business Context
Mục tiêu trọng tâm của dự án là người chơi có thể **lưu tiến độ an toàn trên cả Desktop & Mobile** và chuyển file Save JSON qua lại giữa các thiết bị mà không mất dữ liệu hoặc bị sập game khi nạp nhầm file hỏng (`BR-06`). Đồng thời, triết lý khám phá không trừng phạt (`BR-03`) đòi hỏi **Lửa Trại / Ghế Nghỉ** thực sự hồi phục đầy đủ và lưu mốc an toàn, cùng vòng lặp kinh tế Xu → Ngọc/Thuốc/Bùa để chuẩn bị cho Chương 1–3.

---

## 3. User Stories
- **US-S3-01 (Khoảng Nghỉ Lửa Trại / Ghế Nghỉ):** Là người chơi, khi tương tác với Ghế Nghỉ bờ suối hoặc Lửa Trại Khoảng Nghỉ, tôi muốn toàn đội Tinh Linh được hồi 100% HP/Stamina/trạng thái, cập nhật mốc `lastHavenRespawn` và tự động Auto-save.
- **US-S3-02 (Cửa Hàng Trang Bị & Vật Phẩm):** Là người chơi, khi nói chuyện với Thương Nhân Làng Khởi Nguyên (hoặc mở Quầy hàng), tôi muốn dùng Xu để mua Ngọc Aether, Dược phẩm, Bùa cầm và bán vật phẩm dư theo đúng `buyPrice`/`sellPrice`.
- **US-S3-03 (Auto-Save & 3 Slot Lưu Tay):** Là người chơi, tôi muốn lưu/tải tiến độ vào 3 Slot độc lập hoặc tiếp tục từ Auto-save ngay tại Màn hình Tiêu đề khi mở lại trình duyệt.
- **US-S3-04 (Xuất / Nhập File Save JSON An Toàn):** Là người chơi, tôi muốn xuất file `.json` từ Slot/trạng thái hiện tại để chuyển sang thiết bị khác, và nhập file Save `.json` vào game — nếu file hỏng/sai schema, game báo lỗi rõ ràng và giữ nguyên state hiện hành (`BR-06`).

---

## 4. Functional Requirements
- **FR-S3-01 (Domain Schema `SaveDataV1` & Validation — `src/domain/saveSystem.ts`):**
  - Định nghĩa `SaveDataV1` đúng [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md) §5 (`schemaVersion: 1`, `savedAtIso`, `playTimeSeconds`, `settings`, `player`, `party`, `sanctuaryBox`, `dex`, `inventory`, `worldState`, `expansionHooks`).
  - `validateSaveDataV1(raw)`: kiểm tra `schemaVersion === 1`, `party.length` từ `1..4`, mọi `speciesId` hợp lệ (tùy chọn catalog), chỉ số `level`/`hp`/`maxHp`/`stamina`/`maxStamina` hữu hạn dương/không âm, `coins >= 0`, đủ cấu trúc `worldState` và `expansionHooks`. Từ chối bất kỳ payload lỗi cú pháp hoặc thiếu trường trọng yếu.
- **FR-S3-02 (Kho Lửa Trại & Khoảng Nghỉ — `Rest Haven`):**
  - Tương tác với `rest_bench` hoặc `rest_campfire` trong `OverworldSimulation`: phát sự kiện `{ type: 'haven_rested', mapId, x, y, uid }`.
  - `GameSessionController` bắt `haven_rested`: gọi `roster.healAllParty()`, cập nhật `lastHavenRespawn`, phát âm thanh hồi phục + hiệu ứng hạt sáng, hiển thị toast & tự động Auto-save.
- **FR-S3-03 (Hệ Thống Cửa Hàng — `src/domain/shopSystem.ts` & NPC Thương Nhân):**
  - `buyShopItem(coins, inventory, itemConfig, quantity)` & `sellShopItem(coins, inventory, itemConfig, quantity)`: kiểm tra Xu đủ, số lượng `>= 1`, không bán `key_item` hoặc vật phẩm không có trong túi.
  - Bổ sung NPC `npc_merchant_lan` tại Làng Khởi Nguyên (`x=15, y=19`) và UI `ShopModalView` (`Mua` / `Bán`, song ngữ VI/EN, nút `>= 48px` trên Mobile).
- **FR-S3-04 (Dịch Vụ Lưu Trữ & Đồng Bộ Phiên — `src/app/saveStorage.ts` & `src/app/gameSession.ts`):**
  - `buildSaveSnapshot()` xuất toàn bộ `GameSessionController` state (`sim`, `roster`, `settings`, `playTimeSeconds`, `lastHavenRespawn`, `expansionHooks`) thành `SaveDataV1`.
  - `applySaveSnapshot(data)` khôi phục trọn vẹn đội hình, Box, Dex, túi đồ, Xu, vị trí bản đồ, `openedBlocks`, `worldFlags`, `lastHavenRespawn` và `settings` (gồm VI/EN & chế độ căn nhịp).
  - Quản lý `auto`, `slot_1`, `slot_2`, `slot_3` qua `StorageAdapter` (mặc định `localStorage`, dễ test unit bằng memory adapter).
- **FR-S3-05 (UI Lưu / Tải / Export / Import & Màn Hình Tiêu Đề):**
  - `TitleScreenView`: nút **Tiếp Tục / Tải Lưu** (`data-testid="btn-title-continue"`) xuất hiện/khả dụng khi có dữ liệu lưu hợp lệ, cùng nút **Nhập Save JSON**.
  - `HudView` & `SaveModalView` (`data-testid="btn-hud-save"` / `data-testid="save-modal"`): lưu/tải `Slot 1..3`, hiển thị `Auto-save`, tải xuống `.json` (`Export JSON`) và chọn/dán `.json` (`Import JSON`), báo lỗi an toàn nếu JSON hỏng.

---

## 5. Business Rules
- Tuân thủ toàn bộ `BR-01`..`BR-07` ở Spec mẹ: không xóa/ghi đè state đang chơi khi Import file hỏng (`BR-06`); không có tính năng đăng nhập/server ngoài (`Out Of Scope`); nút cảm ứng `>= 48×48 CSS px`.

---

## 6. Permissions
- Mọi tính năng Save/Load/Shop/Haven chạy cục bộ không cần xác thực. `src/domain/**` tiếp tục thuần 100% (không dùng `window`, `localStorage`, `DOM`).

---

## 7. Integrations
- Tái sử dụng `GameSessionController`, `RosterManager`, `items.config.json`, `AudioEngine`, `ParticlePool`, `HudView`, `TitleScreenView`, `i18n/{vi,en}.json`.

---

## 8. Non Functional Requirements
- Độ trễ Save/Load snapshot `< 25ms`. Không làm mất dữ liệu các ca Lát 1–2 (`TitleScreen` vẫn hiển thị `btn-start-journey` đầu tiên, giữ nguyên vị trí `HUD`, giữ nguyên tất cả testid cũ).

---

## 9. Acceptance Criteria
- **AC-S3-01:** `SaveDataV1` serialize/deserialize khôi phục nguyên vẹn `party`, `sanctuaryBox`, `dex`, `inventory`, `coins`, `player`, `lastHavenRespawn`, `worldState`, `settings` và `expansionHooks`; `validateSaveDataV1` từ chối an toàn JSON sai cú pháp/sai `schemaVersion`/`party` rỗng/giá trị âm và giữ nguyên phiên đang chạy.
- **AC-S3-02:** Tương tác Ghế Nghỉ / Lửa Trại (`rest_bench` / `rest_campfire`) hồi 100% HP & Stamina toàn đội, cập nhật `lastHavenRespawn` và kích hoạt Auto-save.
- **AC-S3-03:** `ShopSystem` & UI Cửa Hàng cho phép mua bằng Xu (từ chối khi thiếu Xu) và bán vật phẩm hợp lệ (từ chối `key_item` hoặc quá số lượng sở hữu), đồng bộ VI/EN tức thì.
- **AC-S3-04:** Trên Desktop (`1280×720`) và Mobile (`390×844` / `844×390`), người chơi lưu tay Slot 1, tải lại sau khi reload trang (hoặc bấm Tiếp tục từ Title), Export/Import JSON hợp lệ và thử Import JSON hỏng mà game vẫn an toàn, không crash/không console error, không hồi quy Lát 1–2.

---

## 10. Out Of Scope
- Bản đồ Chương 1–3 (`emerald_meadow`, `glowshroom_woods`...) — triển khai ở Lát 4–6.
- Cloud save / tài khoản trực tuyến (`BR` Phần 2+).
