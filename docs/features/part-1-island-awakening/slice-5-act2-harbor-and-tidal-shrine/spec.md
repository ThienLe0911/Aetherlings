> Status: Validated (2026-12-15) — Delegated by Owner

# Spec Lát 5 — Chương 2: Thị Trấn Cảng Biển, Bờ Đá Ven Biển & Đền Thủy Triều (`slice-5-act2-harbor-and-tidal-shrine`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md) *(áp dụng `BR-01`..`BR-07`)*
- **GDD & Schema dẫn chiếu:** [game-design-document.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/product/game-design-document.md) *(Bản đồ 6–8, Side Quest 1–4)* · [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md)

---

## 1. Goal
Triển khai trọn vẹn **Chương 2 (~25–30 phút chơi)** xuyên suốt 3 bản đồ mới nối tiếp từ *Đền Thảo Mộc* (`sylvan_shrine`):
1. **Nối thông Đền 1 → Chương 2 (`harbor_town` — Khoảng nghỉ 2):** Người chơi mang *Ấn Thảo Mộc (`flag_badge_forest`)* đi qua cổng Đông *Đền Thảo Mộc* tới *Thị Trấn Cảng Biển* (`golden_dusk` + gió biển `sea_breeze`), hồi phục tại Ghế Nghỉ Cảng, mua sắm trang bị cấp cao và làm **3 Nhiệm vụ phụ** (Quán Trà Tinh Linh, Kho Báu Bờ Đá, Mốc 10 loài AetherDex).
2. **Huấn luyện & Tiến hóa tại `cliffside_coast`:** Cung đường ven biển với gờ đá 1 chiều (`LEDGE_SOUTH` / `LEDGE_EAST`), Trainer và Tinh Linh hoang dã Lv.12–16 giúp Starter chạm ngưỡng **Lv.15 Tiến hóa**.
3. **Giải đố 3 Trụ Thủy Triều & Thủ Lĩnh Thủy Triều tại `tidal_grotto_shrine`:** Dẫm mở đủ 3 công tắc trụ đá để hạ mực nước / nối cầu đền trung tâm (`unlockWhenAllFlags`), đánh bại **Thủy Sư Hải (Marina)** (`pebblecrab` Lv.17, `mistjelly` Lv.17, `tidaldrake` Lv.18) nhận **Ấn Thủy Triều (`tidal_seal` + `flag_badge_tidal`)** & Auto-save.

---

## 2. Business Context
Chương 2 nâng cao độ sâu khám phá và chiến thuật đội hình: người chơi vừa gặp **Khoảng nghỉ thứ 2** (*Quán Trà Tinh Linh & Cảng Biển*) để mua `super_aether_orb` / `exp_share_ring` / làm nhiệm vụ phụ lấy bùa hệ, vừa được rèn luyện qua vùng ven biển Lv.12–16 để kích hoạt cơ chế tiến hóa Lv.15 trước khi bước vào trận Boss Đền 2.

---

## 3. User Stories
- **US-S5-01 (Đặt chân tới Thị Trấn Cảng Biển):** Là người chơi vừa hạ Thủ Lĩnh Lý (`flag_badge_forest`), tôi muốn đi về hướng Đông của *Đền Thảo Mộc* để tới *Thị Trấn Cảng Biển* có bầu không khí hoàng hôn ấm áp (`golden_dusk`) và làn gió biển (`sea_breeze`).
- **US-S5-02 (Làm Nhiệm Vụ Phụ Quán Trà & AetherDex):** Là người chơi, tôi muốn nhận lá trà sương từ ngư dân Tâm và giao cho Bà chủ Quán Trà Mai (`sq_01_harbor_tea`), tìm cổ vật bờ biển (`sq_02_relic_collector`), và báo cáo Giáo sư Khoa khi đạt 10 loài trong AetherDex (`sq_03_dex_10`) để nhận phần thưởng hữu ích.
- **US-S5-03 (Giải Đố 3 Trụ Thủy Triều Đa Công Tắc):** Là người chơi tại *Hang Đền Thủy Triều*, tôi muốn kích hoạt đủ cả 3 công tắc trụ đá theo bất kỳ thứ tự nào để mở khóa cây cầu dẫn vào điện thờ trung tâm và lưu vĩnh viễn vào `SaveDataV1`.
- **US-S5-04 (Chinh Phục Đền Thủy Triều):** Là người chơi, khi đánh bại **Thủy Sư Hải (Marina)**, tôi muốn nhận **Ấn Thủy Triều (`tidal_seal`)**, cờ `flag_badge_tidal`, cập nhật `QuestEngine` và được Auto-save.

---

## 4. Functional Requirements
- **FR-S5-01 (Bản Đồ & Chuyển Cảnh Chương 2 — `MapRegistry` & `sylvan_shrine`):**
  - Thêm cổng Đông `shrine_to_harbor` trên `sylvan_shrine` yêu cầu `requiredFlag: 'flag_badge_forest'`.
  - Bổ sung 3 bản đồ mới vào `MapRegistry` (`loadPart1WorldBundle()`): `harbor_town` (28×22, Safe Haven), `cliffside_coast` (30×22, gờ đá & cỏ cao), `tidal_grotto_shrine` (28×24, `crystal_glow`, giải đố 3 trụ + Boss Marina).
  - Cổng nối 2 chiều khớp 100%: `sylvan_shrine` ↔ `harbor_town` ↔ `cliffside_coast` ↔ `tidal_grotto_shrine`.
- **FR-S5-02 (Cơ Chế Giải Đố Đa Công Tắc `unlockWhenAllFlags` — `OverworldSimulation`):**
  - Mở rộng `MapInteractiveObject` thêm `unlockWhenAllFlags?: string[]`.
  - Khi bất kỳ `floor_switch` nào được kích hoạt (hoặc khi nạp bản đồ / Load Save), nếu toàn bộ cờ trong `unlockWhenAllFlags` đều đã bật trong `worldFlags` thì tự động mở `unlockTiles` + đặt `setsWorldFlag` của cầu đền (`flag_tidal_bridge_open`).
- **FR-S5-03 (Hệ Thống Nhiệm Vụ Phụ & Đổi Quà NPC — `OverworldSimulation` & `QuestTracker`):**
  - Mở rộng `MapNpcConfig` với `sideQuestConfig` (thuần domain: kiểm tra `requiresFlag` / `requiresItemId` / `requiresDexCount`, tiêu thụ item tùy chọn, trao thưởng `rewardsItemId` / `rewardCoins`, bật `setsFlag`).
  - Mở rộng `quests.config.json` thêm `mq_04_tidal_bridge` (`flag_tidal_bridge_open`), `mq_05_tidal_shrine` (`flag_badge_tidal`) và 3 nhiệm vụ phụ `sq_01_harbor_tea`, `sq_02_relic_collector`, `sq_03_dex_10`.
- **FR-S5-04 (Hiệu Ứng Gió Biển & Ánh Sáng Hoàng Hôn / Hang Pha Lê — `particles.ts` & `renderer.ts`):**
  - `ParticlePool` hỗ trợ chế độ `'sea_breeze'` tạo hạt sương biển/cánh hải âu lấp lánh nhẹ.
  - `WorldRenderer` áp dụng lớp phủ sắc ấm hoàng hôn (`golden_dusk`) và sắc lam huyền bí (`crystal_glow`) mượt ở lớp HD mà không làm mờ pixel ground.
- **FR-S5-05 (Vật Phẩm Mới Chương 2 — `items.config.json`):**
  - Thêm `dew_tea_leaf` (`key_item` dùng cho `sq_01_harbor_tea`) và `tidal_seal` (`key_item` chứng nhận Đền 2).

---

## 5. Business Rules
- Tuân thủ toàn bộ `BR-01`..`BR-07` ở Spec mẹ: dữ liệu `SaveDataV1` lưu trọn vẹn map Chương 2 (`harbor_town`, `cliffside_coast`, `tidal_grotto_shrine`), `lastHavenRespawn` cập nhật khi nghỉ ở `harbor_rest_bench`, cờ 3 trụ + cầu giữ nguyên sau Save/Load, trận Boss Marina chặn bắt & chặn chạy.

---

## 6. Permissions & Architecture
- `src/domain/**` giữ thuần 100%, không import `engine/`, `ui/` hay `DOM`.
- Mọi nút UI mới (nếu có) tuân thủ kích thước chạm tối thiểu `48×48px`.

---

## 7. Acceptance Criteria
- **AC-S5-01:** `validateWorldMapsBundle` xác thực thành công toàn bộ bản đồ Chương 1 + Chương 2 (`8` maps), mọi portal 2 chiều, loài wild/trainer, vật phẩm và khóa dịch VI/EN hợp lệ 100%.
- **AC-S5-02:** Cổng Đông `sylvan_shrine` chặn khi chưa có `flag_badge_forest` và thông sang `harbor_town` khi đã có `flag_badge_forest`; `harbor_rest_bench` hồi 100% HP/STA và cập nhật `lastHavenRespawn`.
- **AC-S5-03:** Người chơi hoàn thành được ít nhất `sq_01_harbor_tea` (nhận `dew_tea_leaf` từ `npc_fisher_tam` → đổi `exp_share_ring` + `250` Coins từ `npc_tea_master_mai`), `sq_02_relic_collector` (nhặt `coast_relic_chest` → nhận `tidal_charm`), và `sq_03_dex_10` (`>= 10` loài trong AetherDex → nhận `5` `super_aether_orb`).
- **AC-S5-04:** Ở `tidal_grotto_shrine`, dẫm 1 hoặc 2 trụ thì cầu vẫn ĐÓNG; chỉ khi đủ cả 3 công tắc (`flag_tidal_p1`, `flag_tidal_p2`, `flag_tidal_p3`) mới mở toàn bộ cầu trung tâm (`flag_tidal_bridge_open`), và giữ nguyên sau Save/Load.
- **AC-S5-05:** Đánh bại **Thủy Sư Hải (Marina)** (`pebblecrab` Lv.17, `mistjelly` Lv.17, `tidaldrake` Lv.18) nhận `tidal_seal` + `flag_badge_tidal` + Auto-save; Playwright E2E Desktop & Mobile pass `0` console error, toàn bộ test Lát 1–4 không hồi quy.

---

## 8. Out Of Scope
- Chương 3 (`sky_hotspring_haven`, `storm_summit_sanctum`, `northern_astral_gate`) và Hall of Fame Kết Phần 1 — triển khai ở Lát 6.
