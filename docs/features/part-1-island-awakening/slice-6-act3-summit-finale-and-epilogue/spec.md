> Status: Validated (2026-12-15) — Delegated by Owner

# Spec Lát 6 — Chương 3: Suối Nước Nóng, Đỉnh Lôi Sơn, Chung Kết Phần 1 & Cổng Cổ Đại Phương Bắc (`slice-6-act3-summit-finale-and-epilogue`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md) *(áp dụng `BR-01`..`BR-07`)*
- **GDD & Schema dẫn chiếu:** [game-design-document.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/product/game-design-document.md) *(Bản đồ 9–10, Hậu Truyện, Expansion Hooks)* · [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md)

---

## 1. Goal
Hoàn thành **Chương 3 & Cái kết Phần 1 (~25–30 phút chơi)** nối tiếp từ *Hang Đền Thủy Triều* (`tidal_grotto_shrine`) cho đến vinh danh Đại sảnh và mở khóa vùng hậu truyện Phần 2:
1. **Suối Nước Nóng Trên Mây (`sky_hotspring_haven` — Khoảng nghỉ 3):** Nối từ cổng Đông *Hang Đền Thủy Triều* (`flag_badge_tidal`), hồi phục 100% HP/STA, Cửa hàng tổng hợp đỉnh núi, mốc AetherDex 18 loài (`sq_04_dex_18`), và sự kiện triệu hồi Tinh Linh bí ẩn **`#023 Pha Lê Ngọc (Crystag)` Lv.21** tại Điện Pha Lê (`crystal_altar`) kèm Side Quest `sq_05_crystag_mystery`.
2. **Đỉnh Lôi Sơn & Chính Điện Hộ Pháp (`storm_summit_sanctum`):**
   - Giải đố 2 Công Tắc Lôi Quang (`storm_switch_west`, `storm_switch_east` → `flag_storm_bridge_open`) nối cầu qua khe vực sét.
   - Đánh bại **Lôi Sư Phong (Volt)** (`lumivolt` Lv.22, `galewing` Lv.22, `thunderfang` Lv.23) → nhận **`storm_seal`** + `flag_badge_storm`.
   - Khi đã có `flag_badge_storm`, thách đấu Boss Chung Kết Phần 1 **Hộ Pháp Hư Không (Aetherion)** (`crystag` Lv.25, `aetherion` Lv.26) → thắng trận bật **`flag_part1_cleared`** + **`expansionHooks.part1Cleared = true`**, Auto-save và mở màn hình **Đại Sảnh Vinh Danh (`VictoryModalView` / Hall of Fame)**.
3. **Cánh Cổng Cổ Đại Phương Bắc (`northern_astral_gate` — Vùng Hậu Truyện & Cài Hạt Phần 2):**
   - Mở khóa sau `flag_part1_cleared`. Cho phép săn bắt **`#024 Aetherion` Lv.26 hoang dã** theo `BR-04`.
   - Khảo sát **Bia Cổng Cổ Đại Phương Bắc** đặt `expansionHooks.northernAstralGateInspected = true` và thêm `'astral_shard_north'` vào `expansionHooks.astralRelicShards`, lưu trọn vẹn trong `SaveDataV1` JSON cho Phần 2 (`BR-07`).

---

## 2. Business Context
Lát 6 khép lại toàn bộ cung đường > 1 giờ của **Phần 1: Phong Ấn Đảo Tinh Linh** với đủ 11 vùng bản đồ liên thông (`starter_village` → `northern_astral_gate`), 3 Ấn Nguyên Tố + trận Chung Kết Hộ Pháp, màn hình Hall of Fame và cơ chế `expansionHooks` sẵn sàng nhập file Save JSON sang Phần 2.

---

## 3. User Stories
- **US-S6-01 (Suối Nước Nóng & Pha Lê Ngọc `#023 Crystag`):** Là người chơi mang *Ấn Thủy Triều*, tôi muốn nghỉ ngơi tại *Suối Nước Nóng Trên Mây*, làm Side Quest AetherDex 18 loài và đánh thức `#023 Crystag` tại Điện Pha Lê để bắt làm đồng đội.
- **US-S6-02 (Đỉnh Lôi Sơn & Lôi Sư Phong):** Là người chơi, tôi muốn giải đố 2 công tắc Lôi Quang và đánh bại **Lôi Sư Phong (Volt)** để nhận *Ấn Lôi Điện (`storm_seal`)*.
- **US-S6-03 (Chung Kết Hộ Pháp & Đại Sảnh Vinh Danh):** Là người chơi đã có đủ 3 Ấn Nguyên Tố, tôi muốn thách đấu **Hộ Pháp Hư Không Aetherion**; khi thắng sẽ xem màn hình Vinh Danh đội hình vô địch và tiếp tục khám phá hậu truyện.
- **US-S6-04 (Cổng Cổ Đại Phương Bắc — Chuẩn bị Phần 2):** Là người chơi đã phá đảo Phần 1, tôi muốn bước qua Cổng Cổ Đại Phương Bắc để bắt lại `#024 Aetherion` hoang dã và thu thập mảnh vỡ Astral lưu vào `SaveDataV1.expansionHooks`.

---

## 4. Functional Requirements
- **FR-S6-01 (Bản đồ Chương 3 & Hậu Truyện — `MapRegistry`):**
  - Thêm cổng Đông `tidal_to_hotspring` trên `tidal_grotto_shrine` (`requiredFlag: 'flag_badge_tidal'`).
  - Sinh và đăng ký 3 bản đồ mới vào `loadPart1WorldBundle()`: `sky_hotspring_haven` (Safe Haven 3), `storm_summit_sanctum` (Đền 3 + Đỉnh Phong Ấn), `northern_astral_gate` (Hậu truyện Phần 2).
- **FR-S6-02 (Bệ Triệu Hồi & Bia Cổng Cổ Đại — `OverworldSimulation`):**
  - Mở rộng `MapInteractiveObject.type` với `'crystal_altar'` (kích hoạt trận wild đặc biệt từ `summonWild?: { speciesId: string; level: number; setsFlag?: string }` như `#023 Crystag Lv.21`, mở lại được nếu chưa bắt hoặc bật flag ngay khi chạm trán) và `'astral_monument'` (ghi nhận khảo sát `setsExpansionHook?: 'northernAstralGateInspected'` + `addsRelicShard?: string` + đối thoại hé lộ Phần 2).
- **FR-S6-03 (Đỉnh Phong Ấn Boss Hộ Pháp & `VictoryModalView`):**
  - Mở rộng `MapNpcConfig` thêm `requiresFlagOnChallenge?: string`, `blockedChallengeDialogueKeys?: string[]`, `triggersPart1Finale?: boolean`.
  - Khi đánh bại NPC có `triggersPart1Finale: true` (`npc_boss_aetherion`): đặt `flag_part1_cleared`, `expansionHooks.part1Cleared = true`, Auto-save `SaveDataV1` và bật `VictoryModalView` (`data-testid="victory-modal"`) hiển thị 3 Ấn Nguyên Tố, đội hình vô địch, thời gian chơi và nút tiếp tục hậu truyện (`>= 48×48px`).
- **FR-S6-04 (Nhiệm vụ & Vật phẩm Chương 3):**
  - Thêm `storm_seal` và `aether_charm` (`element_boost: 'aether'`) trong `items.config.json`; cập nhật `STARTER_VILLAGE_SHOP_ITEM_IDS` hoặc Shop Trạm Suối Nước Nóng (`sky_hotspring_haven`).
  - Thêm `mq_06_storm_summit` (`flag_badge_storm`), `mq_07_part1_finale` (`flag_part1_cleared`), `mq_08_astral_gate_epilogue` (`flag_northern_astral_gate_inspected`), cùng `sq_04_dex_18`, `sq_05_crystag_mystery` trong `quests.config.json`.

---

## 5. Business Rules
- Tuân thủ toàn bộ `BR-01`..`BR-07`: chỉ mở `northern_astral_gate` và cho bắt `#024 Aetherion` hoang dã sau khi `flag_part1_cleared` (đã thắng Hộ Pháp Aetherion); `expansionHooks` trong `SaveDataV1` giữ nguyên vẹn qua Save/Load và Export/Import JSON để nhập tiếp cho Phần 2.

---

## 6. Permissions & Architecture
- `src/domain/**` giữ thuần 100%, không import DOM/engine/ui/app.
- Mọi nút mới (bao gồm `VictoryModalView`) tối thiểu `48×48px`.

---

## 7. Acceptance Criteria
- **AC-S6-01:** `validateWorldMapsBundle` xác thực thành công toàn bộ **11 bản đồ Phần 1** (`starter_village`..`northern_astral_gate`), toàn bộ portal 2 chiều, loài wild/trainer, `spriteId` NPC và từ điển VI/EN đối xứng 100%.
- **AC-S6-02:** Cổng Đông `tidal_grotto_shrine` chặn khi thiếu `flag_badge_tidal` và thông sang `sky_hotspring_haven` khi đủ cờ; Suối Nước Nóng hồi 100% HP/STA + cập nhật respawn; tương tác Điện Pha Lê kích hoạt trận wild `#023 Crystag` Lv.21 bắt được.
- **AC-S6-03:** Giải đố 2 Công Tắc Lôi Quang ở `storm_summit_sanctum` mở cầu qua khe vực sét (`flag_storm_bridge_open`); thắng **Lôi Sư Phong (Volt)** nhận `storm_seal` + `flag_badge_storm`.
- **AC-S6-04:** Không thể thách đấu **Hộ Pháp Aetherion** nếu chưa có `flag_badge_storm`; thắng trận bật `flag_part1_cleared`, `expansionHooks.part1Cleared === true`, Auto-save và mở `VictoryModalView`.
- **AC-S6-05:** Bước sang `northern_astral_gate` (yêu cầu `flag_part1_cleared`), khảo sát Bia Cổng Cổ Đại đặt `expansionHooks.northernAstralGateInspected === true` & `'astral_shard_north'` trong `astralRelicShards`, giữ nguyên khi Export/Import `SaveDataV1` JSON; Playwright E2E Desktop & Mobile pass `0` console error, toàn bộ suite Lát 1–5 không hồi quy.

---

## 8. Out Of Scope
- Nội dung đất liền Phần 2 sau Cổng Cổ Đại Phương Bắc — giữ hook qua `expansionHooks` trong `SaveDataV1`.
