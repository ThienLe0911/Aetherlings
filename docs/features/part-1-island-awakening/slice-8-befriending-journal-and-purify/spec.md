> Status: Validated (2026-12-15)

# Spec Lát 8 — Kết Bạn, Sổ Quan Sát & Thanh Tẩy Trong Trận (`slice-8-befriending-journal-and-purify`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **ADR dẫn chiếu:** [005-island-caretaker-exploration-sanctuary.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/decisions/005-island-caretaker-exploration-sanctuary.md)

---

## 1. Goal
Thay thế vòng lặp "chỉ bắt bằng Ngọc" bằng hệ thống đồng hành ấm áp của **Người Chăm Đảo**:
1. **Kết Bạn Tinh Linh Hiền Hòa (`BefriendSystem` + `BefriendModalView`):** Khi lại gần Tinh Linh `gentle` và tương tác (`E` / `NÓI`), mở bảng Kết Bạn để **Quan Sát thói quen** (mở khóa ghi chú thói quen & món ưa thích trong AetherDex) và **Cho Ăn quả/bánh/trà** tăng `bond`; chạm `bond >= 100`, Tinh Linh tự nguyện gia nhập Đội (hoặc về Khu Vườn `Sanctuary Box` nếu đội đủ 4) và đánh dấu `caught` trong AetherDex!
2. **Thanh Tẩy Quái Vẩn Đục (`Purify` trong `BattleSession`):** Quái `corrupted` bước vào trận ở trạng thái `isCorrupted = true`; người chơi có thêm hành động **Thanh Tẩy (`Purify`)** (vẫn có Action Command hoặc nhấn đúng nhịp) để làm đầy thanh `purifyProgress` đạt `100%` → giải thoát thành công ở trạng thái `'purified'`, thưởng EXP + tăng bond, đồng thời hỗ trợ chế độ nhịp **`chill`** (`1.85×` cửa sổ thời gian) thân thiện cho người chơi muốn thư giãn.
3. **Lưu Trữ Tiến Bộ Tương Thích Ngược (`SaveDataV1.caretakerState`):** Mở rộng `SaveDataV1` thêm trường tùy chọn `caretakerState?: CaretakerStateV1` lưu `observedSpecies` và `creatureBonds` bền vững qua Save/Load & Export/Import JSON.

---

## 2. Functional Requirements
- **FR-S8-01 (`SaveDataV1.caretakerState?` — `src/domain/saveSystem.ts`):**
  - Thêm interface `CaretakerStateV1` với `creatureBonds: Record<string, number>`, `observedSpecies: string[]`, `gardenPlots`, `harvestBasket`, `returnWaystone`, `discoveredMemories`, `activeMealBuff`, `worldTimeMinutes`, `weatherState`.
  - Validate nghiêm ngặt nếu `caretakerState` xuất hiện; cho phép `caretakerState === undefined` để file Save Lát 1–6 cũ vẫn hợp lệ `100%`.
- **FR-S8-02 (`BefriendSystem` — `src/domain/befriendSystem.ts`):**
  - Danh mục món quà/quả kết bạn (`honey_berry`, `stamina_tea`, `dew_potion`, `sun_nectar`, `star_biscuit`) và ánh xạ **món ưa thích theo hệ nguyên tố** của từng loài.
  - `observeSpecies(speciesId, behavior, state)`: ghi nhận loài đã quan sát, trả về key thói quen + gợi ý món ưa thích.
  - `feedCreature(speciesId, primaryElement, itemId, inventory, state, bondMultiplier)`: trừ `1` item trong túi, cộng `+25` bond (`+50` nếu đúng món ưa thích), nhân `bondMultiplier` (mặc định `1.0`), giới hạn tối đa `100`. Nếu chạm `100` → đánh dấu `befriended: true`, `roster.addCapturedOrCaught` đưa vào Đội / `Sanctuary Box` + `markCaught` trong AetherDex!
- **FR-S8-03 (`BattleSession` Thanh Tẩy & Chế Độ `'chill'`):**
  - Mở rộng `TimingMode`: `'standard' | 'relaxed' | 'chill'` (cài đặt được trong `SettingsModalView`). Chế độ `'chill'` nới rộng cửa sổ timing `1.85×` và giúp guard luôn từ `'good'` trở lên.
  - Mở rộng `BattleSession`: thêm `isCorrupted: boolean`, `purifyProgress: number` (`0..100`), phase `'purified'`.
  - Thêm `choosePurify()`: chỉ dùng được khi `isCorrupted === true` ở `command_select` (từ chối sạch trên Trainer thường / trận không Vẩn Đục mà không mất lượt); bước sang `attack_timing` (nhịp Thanh Tẩy) hoặc tăng ngay thanh `purifyProgress` (`+35` cơ bản, `+55` khi HP địch `<= 60%`, nhân `1.4` khi timing `perfect`, `1.15` khi `good`). Đạt `>= 100` → kết thúc trận ở phase `'purified'`, thưởng EXP cho Tinh Linh chủ lực và tính là thắng trận!
- **FR-S8-04 (`BefriendModalView`, `BattleView`, `CompanionMenuView` Dex Tab):**
  - `BefriendModalView` (`src/ui/befriendModal.ts`, `data-testid="befriend-modal"`): dùng DOM API thuần XSS-safe (`createElement` + `textContent`), nút `>= 48×48px`: `btn-observe-creature`, `btn-feed-<itemId>`, `btn-befriend-close`.
  - `BattleView`: hiển thị thanh Thanh Tẩy & nút `btn-battle-purify` (`>= 48px`) khi `battle.isCorrupted === true`.
  - `CompanionMenuView` (tab `dex`): hiển thị ghi chú quan sát & mức độ thân thiết (`bond`) nếu đã quan sát loài đó.

---

## 3. Acceptance Criteria
- **AC-S8-01:** `validateSaveDataV1` chấp nhận cả file Save cũ không có `caretakerState` lẫn file Save mới có `caretakerState`, và từ chối payload `caretakerState` sai kiểu/lỗi.
- **AC-S8-02:** Quan sát & cho ăn Tinh Linh Hiền Hòa cộng đúng bond (`+25` thường, `+50` món ưa thích), đạt `100` tự nguyện gia nhập Đội / `Sanctuary Box` + cập nhật AetherDex, lưu qua Save/Load.
- **AC-S8-03:** Trận quái Vẩn Đục (`isCorrupted: true`) hiển thị Thanh Tẩy, `choosePurify()` tích đầy `100%` chuyển sang `'purified'`, thưởng EXP & đánh dấu giải thoát; trên Trainer thường `choosePurify()` bị từ chối không mất lượt; chế độ `'chill'` hoạt động trong Settings & Battle.
- **AC-S8-04:** `BefriendModalView`, `BattleView`, `CompanionMenuView` & `SettingsModalView` đều XSS-safe, có nút `>= 48×48px`, VI/EN đối xứng 100%.
- **AC-S8-05:** Playwright E2E Desktop (`1280×720`) & Mobile (`390×844`) kiểm chứng Quan sát + Cho ăn Kết bạn sinh vật `gentle` và Thanh Tẩy quái `corrupted` + reload giữ nguyên tiến độ, `0` console error, không hồi quy Lát 1–7.
