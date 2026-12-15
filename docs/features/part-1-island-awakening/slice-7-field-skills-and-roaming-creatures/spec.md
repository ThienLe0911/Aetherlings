> Status: Validated (2026-12-15) — Delegated by Owner

# Spec Lát 7 — Kỹ Năng Tinh Linh Ngoài Bản Đồ & Quái Hiện Hữu Trên Bản Đồ (`slice-7-field-skills-and-roaming-creatures`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **ADR dẫn chiếu:** [005-island-caretaker-exploration-sanctuary.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/decisions/005-island-caretaker-exploration-sanctuary.md)

---

## 1. Goal
Chuyển trải nghiệm khám phá thế giới sang nhịp điệu **Người Chăm Đảo**:
1. **Kỹ năng Tinh Linh ngoài bản đồ (`FieldSkillSystem`):** Mỗi nguyên tố (Hỏa/Thủy/Thảo/Lôi/Thổ/Hư Không) có kỹ năng riêng để hóa giải vật cản đặc trưng (`thorn_bush`, `ancient_brazier`, `tide_barrier`, `dry_sprout`, `vine_gap`, `volt_relay`, `buried_mound`, `mist_veil`) mở lối tắt hoặc rương phần thưởng/hạt giống.
2. **Quái hiện hữu trực quan trên bản đồ (`RoamingCreatureSystem`):** Sinh Tinh Linh đi lại, nghỉ ngơi (`zZ`) hoặc kiếm ăn (`♪`) ngay trên bản đồ theo `encounterTable` của từng vùng với hai thái độ **`gentle`** (hiền hòa — lại gần không tự đánh, có thể quan sát/tương tác) và **`corrupted`** (bị Vẩn Đục — có hào quang tím tối, chạm vào hoặc tương tác sẽ bước vào trận đấu Thanh Tẩy).
3. **Bỏ phụ thuộc gặp quái ngẫu nhiên trong cỏ cao:** Khi bản đồ có hệ thống quái hiện hữu (`roamingCreatures.length > 0`), đi trong cỏ cao không còn nhảy trận ngẫu nhiên bất ngờ — người chơi chủ động quan sát và tiếp cận Tinh Linh theo nhịp chill của mình.

---

## 2. Business Context
Đây là nền tảng đầu tiên của `ADR-005`: biến đội hình Tinh Linh thành những người bạn đồng hành thực thụ ngoài bản đồ và trả lại sự chủ động hoàn toàn cho người chơi khi khám phá thiên nhiên.

---

## 3. User Stories
- **US-S7-01 (Kỹ năng nguyên tố mở lối):** Là Người Chăm Đảo, khi đứng trước bụi gai, rễ khô, cột tụ điện, ụ đất, mầm khô hoặc màn sương Aether và bấm `F` (hoặc chạm nút `KỸ NĂNG`), nếu trong đội có Tinh Linh đúng hệ thì vật cản được hóa giải, mở ô đi mới và tặng quà/hạt giống; nếu chưa có đúng hệ thì game gợi ý rõ cần nguyên tố nào.
- **US-S7-02 (Quái sống động trên bản đồ):** Là người chơi, tôi muốn nhìn thấy Tinh Linh tự nhiên đi dạo, ngủ hoặc kiếm ăn trên bản đồ thay vì bị hút vào trận ngẫu nhiên từ cỏ cao.
- **US-S7-03 (Phân biệt Hiền Hòa & Vẩn Đục):** Là người chơi, tôi muốn nhận biết rõ Tinh Linh Hiền Hòa (không tự tấn công, lại gần nói chuyện/tương tác êm dịu) và Tinh Linh bị Vẩn Đục (hào quang tối, chạm vào mới vào trận để chiến đấu/Thanh Tẩy).

---

## 4. Functional Requirements
- **FR-S7-01 (`FieldSkillSystem` — `src/domain/fieldSkills.ts`):**
  - Định nghĩa bảng ánh xạ 6 hệ → kỹ năng (`fire`, `water`, `grass`, `electric`, `earth`, `aether`) và mô tả các loại vật cản (`FieldObstacleKind`):
    - `fire`: đốt `thorn_bush`, thắp `ancient_brazier`
    - `water`: hạ `tide_barrier`, tưới `dry_sprout`
    - `grass`: mọc cầu từ `vine_gap`
    - `electric`: kích hoạt `volt_relay`
    - `earth`: đào `buried_mound`
    - `aether`: xua tan `mist_veil`
  - Mở rộng `MapInteractiveObject` với `type: 'field_obstacle'`, `requiredElement?: ElementType`, `obstacleKind?: FieldObstacleKind`.
  - Khi kích hoạt `fieldSkillPressed` (`F` / `touch-btn-skill`) hoặc tương tác (`E`) trước `field_obstacle` chưa mở: nếu `partyElements` chứa `requiredElement`, đánh dấu `opened = true`, lưu `globalOpenedObjects` + `setsWorldFlag`, áp dụng `unlockTiles` + trao `reward` (nếu có), phát `{ type: 'field_skill_used', uid, element, obstacleKind, reward }`; nếu thiếu hệ, phát `{ type: 'field_skill_missing_element', uid, requiredElement }` và mở thoại gợi ý.
- **FR-S7-02 (`RoamingCreatureSystem` — `src/domain/roamingCreatures.ts`):**
  - Sinh và cập nhật `RoamingCreatureRuntime[]` dựa trên `map.encounterTable` trên các ô `WALKABLE` hoặc `TALL_GRASS` an toàn (không chặn spawn/portal/NPC/object).
  - Mỗi sinh vật có `uid`, `speciesId`, `level`, `x`, `y`, `facing`, `behavior` (`wandering` | `resting` | `foraging`), `temperament` (`gentle` | `corrupted`), `moveCooldown`.
  - Vật lý mượt: chỉ chọn bước nhỏ trong bán kính quanh điểm gốc (`homeX/homeY`), dừng khi hội thoại/modal mở.
  - Khi bản đồ có `roamingCreatures.length > 0`, `OverworldSimulation.checkTallGrassEncounter` bỏ qua random encounter ngẫu nhiên (vẫn giữ nguyên hàm cho map không có roaming hoặc gọi `startWildBattle` trực tiếp để bảo toàn unit test Lát 1–6).
  - Khi chạm vào sinh vật `corrupted` (khoảng cách <= 12px, `z === 0`): phát `{ type: 'roaming_corrupted_encounter', creature }` → mở trận với sinh vật đó (và đánh dấu tạm biến mất/đã xử lý trên map hiện tại). Khi nhấn tương tác (`E`) với sinh vật `gentle` phía trước: phát `{ type: 'roaming_creature_interacted', creature }`.
- **FR-S7-03 (Dữ liệu vật cản trên bản đồ & HUD/Input/Renderer):**
  - Đặt `field_obstacle` hợp lý trên `emerald_meadow`, `glowshroom_woods`, `cliffside_coast`, `tidal_grotto_shrine`, `storm_summit_sanctum` dẫn tới phần thưởng hoặc lối tắt phụ (không chặn đường cốt truyện chính đã test ở Lát 4–6).
  - `UnifiedInputController`: thêm phím `KeyF` → `fieldSkillPressed`.
  - `VirtualTouchPad`: thêm nút `touch-btn-skill` (`>= 48×48px`) không gây tràn ngang Mobile `390×844` / `844×390`.
  - `WorldRenderer`: vẽ `field_obstacle` (chỉ khi `!opened`) và vẽ `RoamingCreatureRuntime` dùng đúng sprite từ `creatures_sheet.png`, thêm hào quang tím tối cho `corrupted` và ký hiệu nhỏ cho `gentle`.

---

## 5. Business Rules & Architecture
- `src/domain/**` giữ thuần 100%.
- Toàn bộ 11 bản đồ hiện có vẫn pass `validateWorldMapsBundle(bundle, vi, en)`.
- Không phá vỡ bất kỳ test Lát 1–6 nào (`loadAct1WorldBundle()` giữ nguyên 5 map; nút chạm Mobile không che khuất hay tràn viewport).

---

## 6. Acceptance Criteria
- **AC-S7-01:** `FieldSkillSystem` kiểm tra chính xác đủ 6 hệ (`fire`, `water`, `grass`, `electric`, `earth`, `aether`) và 8 loại `FieldObstacleKind`; dùng đúng hệ mở `unlockTiles` + nhận `reward` + giữ trạng thái mở sau Save/Load; thiếu hệ trả về đúng gợi ý nguyên tố và giữ nguyên vật cản.
- **AC-S7-02:** `RoamingCreatureSystem` sinh quái trên các map có `encounterTable` ở ô an toàn, cập nhật hành vi `wandering` / `resting` / `foraging`, và vô hiệu hóa random encounter trong cỏ cao khi map có roaming creatures.
- **AC-S7-03:** Tương tác sinh vật `gentle` phát `roaming_creature_interacted` (không tự lao vào đánh); chạm sinh vật `corrupted` phát `roaming_corrupted_encounter` mở trận đấu.
- **AC-S7-04:** `validateWorldMapsBundle` trên tất cả bản đồ với các `field_obstacle` mới trả về `valid: true`, `vi.json <-> en.json` đối xứng 100%.
- **AC-S7-05:** Playwright E2E Desktop (`1280×720`) & Mobile (`390×844`): bấm `F` / nút `touch-btn-skill` (`>= 48×48px`) hóa giải vật cản, thấy quái roaming trên bản đồ, reload giữ nguyên vật cản đã mở, `0` console error, `0` hồi quy suite Lát 1–6.
