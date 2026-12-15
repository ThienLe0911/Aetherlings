> Status: Validated (2026-12-15) — Delegated by Owner

# Spec Lát 2 — Chiến Đấu Action Command, Thu Phục, Tiến Hóa & Menu Đội Hình / AetherDex (`slice-2-battle-capture-and-training`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md) *(áp dụng `BR-01`..`BR-07`)*
- **Kiến trúc & Schema dẫn chiếu:** [architecture.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/architecture.md) · [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md) · [ADR-004](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/decisions/004-modern-crisp-pixel-lighting-pipeline.md)

---

## 1. Goal
Hoàn thiện trọn vẹn vòng lặp cốt lõi **Pokémon × Mario RPG** của **Aetherlings**: chạm Tinh Linh hoang dã trong bụi cỏ cao (`TALL_GRASS`), chuyển cảnh mượt vào trận đấu Dual-Layer Crisp Pixel + Ánh sáng ấm HD, ra chiêu & đỡ đòn với vòng tròn **Action Command** (`Chuẩn` / `Thư Giãn`), tung Ngọc Aether thu phục Tinh Linh (tự chuyển Kho khi đội > 4), nhận EXP lên cấp/học chiêu/tiến hóa, rút lui an toàn khi cả đội ngất, và quản lý **Đội Hình / Túi Đồ / AetherDex 24 loài** song ngữ **VI / EN** trên cả Desktop và Mobile.

---

## 2. Business Context
Lát 1 đã chốt vững chắc nền tảng di chuyển, vật lý 2.5D và mỹ thuật Crisp Pixel × Stardew Valley. Lát 2 đưa vào toàn bộ hệ thống sinh thái 24 loài Tinh Linh (`#001`–`#024`) và 6 nguyên tố từ GDD để người chơi thật sự bước vào chu trình chiến đấu — thu phục — huấn luyện, tạo trục xương sống cho các chương cốt truyện ở Lát 3–6.

---

## 3. User Stories
- **US-S2-01 (Gặp quái Cỏ cao & Vào trận):** Là người chơi, khi đi trong bãi cỏ cao của vùng tập luyện/đồng cỏ, tôi muốn gặp Tinh Linh hoang dã ngẫu nhiên và chuyển cảnh mượt vào màn đấu thiên nhiên sắc nét.
- **US-S2-02 (Chiến đấu Action Command kiểu Mario RPG):** Là người chơi, tôi muốn chọn chiêu theo nguyên tố và bấm `Space` (hoặc nút chạm lớn trên Mobile) đúng lúc vòng tròn thu hẹp để tăng sát thương (`Perfect`/`Good`) và căn nhịp đỡ đòn giảm sát thương nhận vào, hoặc bật chế độ *Thư Giãn* để chơi nhẹ nhàng.
- **US-S2-03 (Thu phục & Kho Tinh Linh):** Là người chơi, tôi muốn ném Ngọc Aether lên Tinh Linh hoang dã bị làm yếu để thu phục; nếu đội đã đủ 4 con thì tinh linh mới tự động gửi vào *Kho Tinh Linh*, đồng thời hệ thống không cho phép ném ngọc cướp Tinh Linh của Huấn luyện viên khác.
- **US-S2-04 (EXP, Tiến hóa & An toàn khi Thua):** Là người chơi, tôi muốn Tinh Linh tăng cấp, học chiêu mới, tiến hóa khi đủ cấp độ và nếu cả đội kiệt sức sẽ được đưa về Trạm Nghỉ an toàn hồi 100% HP mà không mất vật phẩm hay EXP.
- **US-S2-05 (Quản lý Đội hình, Túi đồ & AetherDex):** Là người chơi, tôi muốn mở bảng Đội Hình / Túi Đồ / AetherDex bất kỳ lúc nào trên bản đồ để sắp xếp đội, hoán đổi từ Kho, gắn bùa tăng hệ, dùng dược phẩm hồi máu và xem thông tin 24 loài đã gặp/đã bắt.

---

## 4. Functional Requirements
- **FR-S2-01 (Dữ liệu 24 Loài, 28 Chiêu thức & `creatures_sheet.png`):**
  - Định nghĩa đủ 24 loài Tinh Linh (`#001 pyrokit` .. `#024 aetherion`) trong `src/data/creatures.config.json` (có `baseStats`, `learnset`, `evolution`, `futureExpansion`) và 28 chiêu thức đủ 6 hệ (`fire`, `water`, `grass`, `electric`, `earth`, `aether`) trong `src/data/moves.config.json`.
  - Bổ sung vật phẩm chiến đấu/huấn luyện vào `src/data/items.config.json` (`super_aether_orb`, `revive_leaf`, `stamina_tea`, `tidal_charm`, `verdant_charm`, `volt_charm`, `exp_share_ring`).
  - Sinh `public/assets/sprites/creatures_sheet.png` (`512×96`, 24 loài × 2 frame `32×32`, viền `#262335`) qua `scripts/generate-sprites.ts`.
- **FR-S2-02 (Hệ thống Nguyên tố & Công thức Chỉ số/Sát thương GDD):**
  - Cài đặt đầy đủ bảng tương khắc 6 nguyên tố (`×1.5` khắc, `×0.67` yếu, `×1.25` `Aether` vs `Aether`).
  - Công thức HP, Stat theo cấp (`Lv.1..30`), sát thương gồm `STAB ×1.2`, `Type`, `Timing`, và `Held Item` boost.
- **FR-S2-03 (Battle FSM & Action Command Chuẩn / Thư Giãn):**
  - Hỗ trợ trận Hoang dã (`isTrainerBattle = false`) và trận Huấn luyện viên (`isTrainerBattle = true`).
  - Khi ra chiêu có `actionCommand`, hiển thị vòng tròn thu hẹp (`approachDurationMs`) và đánh giá `perfect` (`×1.25`) / `good` (`×1.12`) / `normal` (`×1.0`).
  - Khi đối thủ phản công, cho phép căn nhịp Guard (`perfect` giảm còn `×0.65`, `good` còn `×0.82`, `normal` `×1.0`).
  - Khi `timingMode === 'relaxed'` (`BR-05`), cửa sổ bấm nới `×1.6` và phòng thủ tự động đạt tối thiểu `good`.
- **FR-S2-04 (Thu phục, Kho & Rút lui An toàn):**
  - Công thức thu phục `P_catch <= 0.98` phụ thuộc HP còn lại, `catchRate`, hệ số Ngọc và trạng thái bất lợi; hỗ trợ truyền RNG giả lập để kiểm thử tất định.
  - Bắt thành công → ghi `AetherDex` (`seen = true, caught = true`), đưa vào đội nếu `< 4` hoặc vào *Kho Tinh Linh* nếu đội đủ 4 (`BR-02`).
  - Ném ngọc trong trận Trainer bị từ chối rõ ràng, không trừ ngọc, không mất lượt (`BR-04`).
  - Thua trận (tất cả Tinh Linh trong đội 0 HP) → kích hoạt kết quả `defeat_safe_retreat`: hồi 100% HP/Stamina tại Trạm Nghỉ gần nhất (`lastHavenRespawn`), giữ nguyên toàn bộ vật phẩm và EXP (`BR-03`).
- **FR-S2-05 (EXP, Lên cấp, Học chiêu & Tiến hóa):**
  - Đánh bại hoặc thu phục Tinh Linh cộng EXP (`×1.25` nếu đang đeo `exp_share_ring`), tăng cấp từ `1..30`, mở khóa chiêu mới theo `learnset` (tối đa 4 chiêu hoạt động), và tự động kích hoạt **Tiến hóa** khi đạt `evolution.minLevel`, cập nhật `AetherDex` loài tiến hóa.
- **FR-S2-06 (Cỏ cao Overworld, Render Sân Đấu & Menu Đội/Túi/Dex):**
  - Bổ sung vùng cỏ cao tập luyện (`CollisionType.TALL_GRASS`) ở góc Đông Bắc `starter_village` (`x=32..36, y=5..8`) kèm `encounterTable` để người chơi vào trận tự nhiên ngay tại Lát 2.
  - `WorldRenderer.renderBattle()` vẽ sân đấu thiên nhiên theo đúng Dual-Layer `480×270` + ánh sáng HD `1280×720` kèm vòng tròn Action Command sáng rõ.
  - `BattleView` và `CompanionMenuView` (mở bằng phím `Tab` hoặc nút `🐾 Đội & Dex` trên HUD) dùng giao diện khung gỗ & giấy da Stardew, đổi ngôn ngữ `VI ↔ EN` tức thì và nút chạm Mobile `≥ 48×48px`.

---

## 5. Business Rules
- Tuân thủ toàn bộ `BR-01`..`BR-07` từ [Spec mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md).
- Khi `screen === 'battle'` hoặc đang mở `CompanionMenuView`, điều khiển đi bộ trên Overworld tạm khóa hoàn toàn.

---

## 6. Permissions & Input States
- Trên màn đấu: hỗ trợ bấm chuột/chạm nút UI hoặc dùng phím tắt (`Space` để căn nhịp Action Command, `Esc` mở Settings bất kỳ lúc nào).
- Trên bản đồ: phím `Tab` bật/tắt Menu Đội Hình / Túi Đồ / AetherDex (khi không có hộp thoại đang mở).

---

## 7. Integrations
- Đọc cấu hình từ `src/data/{creatures.config.json,moves.config.json,items.config.json}` và `src/data/maps/starter_village.map.json`.
- Nạp thêm `creatures_sheet.png` trong `loadSpriteAssets()`.

---

## 8. Non Functional Requirements
- Không gây bất kỳ hồi quy nào cho `48/48` unit test và `3/3` Playwright E2E của Lát 1 (kể cả trạng thái `coins === 0` và `inventory === {}` mặc định lúc bắt đầu hành trình ở Lát 1).
- Khung hình 60fps ổn định; mọi nút cảm ứng Mobile trong trận đấu và Menu có kích thước tối thiểu `48×48 CSS px`.

---

## 9. Acceptance Criteria
- **AC-S2-01:** `creatures.config.json` đủ 24 loài `#001..#024`, `moves.config.json` đủ 28 chiêu 6 hệ, `creatures_sheet.png` (`512×96`) hợp lệ và 100% khóa dịch `vi.json`/`en.json` đối xứng.
- **AC-S2-02:** Bảng tương khắc 6 hệ (`×1.5`, `×0.67`, `×1.25` Aether-vs-Aether), công thức HP/Stat và công thức sát thương (`STAB ×1.2`, `Timing`, `Held Item`, tối thiểu `1`) hoạt động chính xác.
- **AC-S2-03:** `BattleSession` thực thi đầy đủ Action Command Attack (`Perfect ×1.25`/`Good ×1.12`/`Normal`) và Guard (`0.65`/`0.82`/`1.0`), đồng thời chế độ `Relaxed` nới cửa sổ `×1.6` và tự đỡ tối thiểu `Good`.
- **AC-S2-04:** Công thức thu phục `P_catch <= 0.98`; bắt thành công con thứ 5 gửi vào `box`; ném ngọc trong trận Trainer bị chặn không mất ngọc/lượt; `AetherDex` cập nhật `seen`/`caught`.
- **AC-S2-05:** Thắng trận cộng EXP, lên cấp, học chiêu theo `learnset`, tiến hóa đúng `minLevel`; cả đội 0 HP kích hoạt rút lui an toàn hồi 100% HP tại `lastHavenRespawn` mà không mất đồ/EXP.
- **AC-S2-06:** Đi trong vùng cỏ cao (`TALL_GRASS`) kích hoạt trận hoang dã chuyển cảnh mượt; màn đấu Dual-Layer hiển thị rõ 2 Tinh Linh, thanh HP/Stamina/EXP và vòng tròn Action Command thao tác được bằng `Space` & cảm ứng.
- **AC-S2-07:** Menu `Đội Hình / Túi Đồ / AetherDex` (`Tab` hoặc nút HUD) đổi vị trí đội, chuyển đổi Đội ↔ Kho, dùng thuốc hồi máu, gắn bùa, xem 24 loài Dex và đổi `VI ↔ EN` tức thì, chạy xanh E2E trên cả Desktop `1280×720` và Mobile `390×844` / `844×390` với `0` console error.

---

## 10. Out Of Scope (Thuộc các lát sau)
- Lưu `LocalStorage` đa slot, Xuất/Nhập JSON Save và Cửa hàng mua bán (thuộc **Lát 3**).
- Chuỗi cốt truyện chọn Starter từ Giáo sư Linh và các bản đồ ngoài *Làng Khởi Nguyên* (thuộc **Lát 4, 5, 6**).
