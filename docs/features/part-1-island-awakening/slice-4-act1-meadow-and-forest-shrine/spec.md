> Status: Validated (2026-12-15) — Delegated by Owner

# Spec Lát 4 — Chương 1: Chọn Tinh Linh Đầu Tay, Đồng Cỏ Gió Xanh, Rừng Nấm & Đền Thảo Mộc (`slice-4-act1-meadow-and-forest-shrine`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md) *(áp dụng `BR-01`..`BR-07`)*
- **GDD & Schema dẫn chiếu:** [game-design-document.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/product/game-design-document.md) *(Bản đồ 1–5)* · [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md)

---

## 1. Goal
Triển khai trọn vẹn **Chương 1 (~25 phút chơi)** xuyên suốt 5 bản đồ liên thông từ *Làng Khởi Nguyên* đến *Đền Thảo Mộc*:
1. **Nghi lễ Chọn Tinh Linh Khởi Đầu** cùng Giáo sư Linh (`pyrokit` Hỏa / `aquafin` Thủy / `verdapaw` Thảo) mở khóa Cổng Đông (`flag_chosen_starter`).
2. **Hệ thống Chuyển Bản Đồ Đa Vùng (`MapRegistry` + Portal Transition)** đồng bộ `openedMapObjects`, `floor_switch` (cầu gỗ giải đố), `defeatedTrainers`, `worldFlags` và `SaveDataV1`.
3. **4 Bản đồ mới** giàu thiên nhiên đung đưa + ánh sáng ấm/phát quang sinh học: `emerald_meadow`, `traveler_campfire` (**Khoảng nghỉ 1**), `glowshroom_woods` (`bioluminescent` + công tắc mở cầu `floor_switch`), và `sylvan_shrine` (**Thử thách Đền 1: Thủ Lĩnh Lý / Sylva**).
4. **Hệ thống Nhiệm vụ & Huấn Luyện Viên (`QuestEngine` & Trainer Battles)**: cập nhật mục tiêu HUD theo thời gian thực, đấu Huấn Luyện Viên trên bản đồ không cho chạy/không cho cướp quái, hạ Thủ Lĩnh Sylva nhận **Ấn Thảo Mộc (`sylvan_seal`)** & Auto-save.

---

## 2. Business Context
Sau khi đã có lõi chiến đấu (Lát 2) và Save/Khoảng nghỉ/Cửa hàng (Lát 3), Lát 4 mở ra thế giới khám phá thực thụ theo đúng cấu trúc nhịp **Khám phá → Khoảng nghỉ → Giải đố → Đền Nguyên Tố** của Phần 1, tạo tiền đề tái sử dụng trực tiếp `MapRegistry` và `QuestEngine` cho Chương 2–3 ở Lát 5–6.

---

## 3. User Stories
- **US-S4-01 (Chọn bạn đồng hành & Mở Cổng Đông):** Là người chơi, khi nói chuyện với Giáo sư Linh, tôi muốn chọn 1 trong 3 Tinh Linh khởi đầu (`Hỏa Hồ`, `Cá Nước`, `Mèo Lá`) để mở khóa Cổng Đông bước sang *Đồng Cỏ Gió Xanh*.
- **US-S4-02 (Chuyển Bản Đồ Mượt & Quay Lại An Toàn):** Là người chơi, khi bước vào cổng nối giữa các khu vực, màn hình chuyển cảnh mượt (`slide_fade`) sang bản đồ mới ở đúng tọa độ/hướng đích và có thể đi ngược lại Làng bất cứ lúc nào.
- **US-S4-03 (Giải Đố Công Tắc & Đấu Huấn Luyện Viên):** Là người chơi, tôi muốn dẫm công tắc sàn ở *Rừng Nấm Phát Quang* để mở cầu gỗ vĩnh viễn và đấu với các Huấn Luyện Viên trên đường (thắng nhận Xu, EXP, đánh dấu đã thắng để không bị ép đấu lại).
- **US-S4-04 (Chinh Phục Đền Thảo Mộc):** Là người chơi, khi đánh bại **Thủ Lĩnh Lý (Sylva)** tại *Đền Thảo Mộc*, tôi muốn nhận *Ấn Thảo Mộc (`sylvan_seal`)*, cờ `flag_badge_forest`, hoàn thành nhiệm vụ Chương 1 và được Auto-save.

---

## 4. Functional Requirements
- **FR-S4-01 (Sổ Bộ Bản Đồ `MapRegistry` & Chuyển Bản Đồ — `src/domain/mapRegistry.ts` & `overworldSim.ts`):**
  - Quản lý nạp tập trung `starter_village`, `emerald_meadow`, `traveler_campfire`, `glowshroom_woods`, `sylvan_shrine` cùng danh sách `mapObjects` của tất cả map.
  - Khi đi qua portal đủ điều kiện (`!requiredFlag || worldFlags.has(requiredFlag)`), `OverworldSimulation` phát `{ type: 'portal_triggered', portal }` để `GameSessionController` chạy `TransitionController('slide_fade', ...)` sang `targetMapId` ở `(targetX, targetY, targetFacing)`, đồng thời đổi BGM/particles (`bioluminescent` fireflies ở `glowshroom_woods`) và lưu trạng thái mở khóa cầu `floor_switch` xuyên bản đồ.
- **FR-S4-02 (Công Tắc Sàn `floor_switch` & Cầu Cơ Khí):**
  - Mở rộng `MapInteractiveObject.type` thêm `'floor_switch'` với `setsWorldFlag`, `unlockTiles: [{ x, y, newGroundTile, newCollision }]` đúng [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md) §3.2.
  - Khi đứng/dẫm lên `floor_switch` (hoặc kích hoạt tương tác), mở các ô cầu `unlockTiles`, set `worldFlags`, ghi `opened = true`, và tự động tái áp dụng `unlockTiles` mỗi khi nạp lại bản đồ hoặc load `SaveDataV1`.
- **FR-S4-03 (Nghi Lễ Chọn Starter & Hệ Thống Nhiệm Vụ Chính — `src/domain/questEngine.ts`):**
  - Đọc mục tiêu từ `src/data/quests.config.json`:
    1. `mq_01_first_partner`: Nói chuyện Giáo sư Linh chọn Starter (`flag_chosen_starter`).
    2. `mq_02_meadow_trial`: Khám phá *Đồng Cỏ Gió Xanh*, nghỉ ở *Trạm Lửa Trại Lữ Khách* & mở cầu *Rừng Nấm* (`flag_glowwood_bridge_a_open`).
    3. `mq_03_sylvan_shrine`: Đánh bại **Thủ Lĩnh Lý (Sylva)** ở *Đền Thảo Mộc* (`flag_badge_forest`).
  - Mục tiêu hiện tại hiển thị trực tiếp trên thanh HUD (`hud-objective`), tự động đồng bộ `activeQuestIds`/`completedQuestIds` vào `SaveDataV1`.
- **FR-S4-04 (Đấu Huấn Luyện Viên Trên Bản Đồ):**
  - Mở rộng `MapNpcConfig` thêm `trainerTeam?: Array<{ speciesId: string; level: number }>`, `rewardCoins?: number`, `setsFlagOnWin?: string`, `givesItemIdOnWin?: string`, `requiresFlag?: string`, `starterCeremony?: boolean`.
  - Khi tương tác NPC Huấn Luyện Viên chưa có trong `defeatedTrainers`: phát `{ type: 'trainer_battle_requested', npc }` → mở trận Trainer (`isTrainerBattle: true`, chặn bắt/chặn bỏ chạy theo `BR-04`); thắng trận → thêm vào `defeatedTrainers`, thưởng Xu, tặng vật phẩm/flag, cập nhật Quest & Auto-save.
- **FR-S4-05 (Môi Trường & Kiểm Định Bản Đồ Chương 1):**
  - Sinh và kiểm định tự động toàn bộ 4 map mới (`emerald_meadow`, `traveler_campfire`, `glowshroom_woods`, `sylvan_shrine`) bảo đảm spawn/portal không bị chặn, mọi portal nối 2 chiều khớp tọa độ đi/về, mọi `encounterTable`/`reward.itemId`/i18n VI/EN đều hợp lệ `100%`.

---

## 5. Business Rules
- Tuân thủ toàn bộ `BR-01`..`BR-07` ở Spec mẹ: không mất dữ liệu SaveDataV1 khi đổi bản đồ (`player.mapId` lưu chuẩn xác và khôi phục đúng map khi reload!); trận Trainer chặn bắt & chặn bỏ chạy; cả đội ngất quay về `lastHavenRespawn` (kể cả `traveler_campfire` nếu đã nghỉ ở đó!).

---

## 6. Permissions & Architecture
- `src/domain/**` giữ thuần 100%, không import `engine/`, `ui/` hay `DOM`.

---

## 7. Acceptance Criteria
- **AC-S4-01:** `MapRegistry` nạp và kiểm định hợp lệ 5 bản đồ Chương 1 (`starter_village` → `emerald_meadow` → `traveler_campfire` → `glowshroom_woods` → `sylvan_shrine`), toàn bộ portal nối 2 chiều đều thông suốt khi đủ cờ.
- **AC-S4-02:** Người chơi nói chuyện Giáo sư Linh mở **Nghi lễ Chọn Starter** (`StarterCeremonyModal`), chọn được `pyrokit`/`aquafin`/`verdapaw`, nhận cờ `flag_chosen_starter` và bước qua Cổng Đông sang `emerald_meadow` với chuyển cảnh mượt.
- **AC-S4-03:** Bước lên công tắc sàn ở `glowshroom_woods` (`glowwood_switch_bridge_a`) biến các ô nước thành cầu gỗ đi được (`CollisionType.WALKABLE`), lưu cờ vào `SaveDataV1`, và giữ nguyên cầu mở sau Save/Load.
- **AC-S4-04:** Đấu thắng Huấn Luyện Viên & **Thủ Lĩnh Lý (Sylva)** (`3` Tinh Linh Lv.9–11) nhận `sylvan_seal` + `flag_badge_forest` + Auto-save, cập nhật `QuestEngine` trên HUD; trận Trainer chặn bắt/chặn chạy đúng `BR-04`.
- **AC-S4-05:** Playwright E2E Desktop (`1280×720`) & Mobile (`390×844`) kiểm chứng luồng chọn Starter → qua Cổng Đông → `emerald_meadow` → `glowshroom_woods` mở cầu → thắng Sylva & reload giữ nguyên map/seal với `0` console error, toàn bộ E2E Lát 1–3 không hồi quy.

---

## 8. Out Of Scope
- Chương 2 (`harbor_town`, `cliffside_coast`, `tidal_grotto_shrine`) và Chương 3 (`sky_hotspring_haven`, `storm_summit_sanctum`) — triển khai ở Lát 5 & Lát 6.
