> Status: Validated (2026-12-31)

# Validation: V8.0 — Fun & Depth Overhaul

- **TypeScript:** `npx tsc --noEmit` — **0 lỗi**
- **Unit Tests:** `npm test` — **41/41 file, 221/221 PASS** (215 test cũ + 6 test V8 mới)
- **Production Build:** `npm run build` — **Thành công (`vite build`, 1.51s)**
- **Playwright E2E:** `tests/e2e/v4-ori-exploration.spec.ts` — **6/6 PASS (3.1m)**, 0 console/WebGL errors, 0 mobile overflow (`844×390`), 6 nút cảm ứng bên phải lưới `3×2` đều `>= 48×48px`.
- **Visual Audit (`read_file`):** Đã soi cả 7 ảnh (`v8_bash_combo_hud.png`, `v8_boss1_mushroom_sovereign.png`, `v8_shield_beetle_pogo.png`, `v8_skyroot_spire_backdrop.png`, `v8_boss3_eclipse_entity.png`, `v8_owl_npc_dialog.png`, `v4_mobile_landscape.png`) — đồng bộ phong cách Ori dark fantasy, không chồng HUD, Boss #1 và #3 sắc nét độc bản, tia laser Nhật Thực tỏa sáng tự nhiên.

| Mã ca | AC | Input / Điều kiện | Kết quả mong đợi | Trạng thái |
| --- | --- | --- | --- | --- |
| TC-V8-01 | AC-1 | Hero đứng trong `4.6m` quanh đèn Bash, nhấn `[F]` rồi thả hướng `(0.7, 0.7)` | Vào `bashActive` slow-mo rồi phóng hero, hồi `jumpsRemaining = 2` & `dashCooldown = 0` | PASS |
| TC-V8-02 | AC-1 | Hero Bash gần đạn địch `enemy_spore` (damage 25) | Đạn đổi thành `bashed_orb` phe ta, bay ngược hướng, damage `>= 60` (2.4x), gây `55` Poise lên Boss, vỡ tường nứt/gai | PASS |
| TC-V8-03 | AC-1 | Hero nhấn Bash khi không có mục tiêu trong `4.6m` | Không vào `bashActive`, trả `false` an toàn | PASS |
| TC-V8-04 | AC-2 | Hero trên không nhấn `↓ + J` ngay phía trên `shield_beetle` hoặc `thorn_bed` | Bật Pogo (`vy = 16.4`), hồi double jump & dash, xuyên khiên `shield_beetle` | PASS |
| TC-V8-05 | AC-2 | Hero đã mở `spirit_slam`, ở `y=3.2` xa mục tiêu nhấn `↓ + J` hoặc `↓ + E` | Kích hoạt `spirit_slam` như hành vi V7.4 AC-5 | PASS |
| TC-V8-06 | AC-3 | Hero nhấn Lướt ngay khi đạn/quái `windup` trong `3.2m` | Phát `perfect_counter`, `+25` Linh Lực, `+3` Combo, sóng sát thương `3.8m` | PASS |
| TC-V8-07 | AC-3 | Tính rank combo & hết thời gian `comboTimer` / bị đánh | Rank đúng `D/C/B/A/S` với bonus `1.05..1.5`, reset về 0 khi bị đánh | PASS |
| TC-V8-08 | AC-4 | Đánh thường `attack1` vào mặt trước vs sau lưng `shield_beetle` | Mặt trước bị chặn (`0` dmg, `shield_block`), sau lưng hoặc `skill1`/`pogo` gây sát thương đầy đủ | PASS |
| TC-V8-09 | AC-4 | Giao chiến Boss #1, Boss #2, Boss #3 và hạ gục Boss | Boss #1 tạo `groundTelegraphs`; Boss #2 bắn `shadow_clone`; Boss #3 tạo `eclipseBeams`; hạ Boss bật `bossFinisherTimer > 0` | PASS |
| TC-V8-10 | AC-5 | Hero đứng trên moving platform, phá secret wall, mở chest, bước vào combat arena | Hero dịch chuyển theo bệ; tường vỡ; rương tung `essenceOrbs` và cộng Tinh Hoa; arena sinh đủ 2 wave rồi mở thưởng | PASS |
| TC-V8-11 | AC-6 | Đọc save V7 cũ không có field V8 & hoàn thành/nhận thưởng 3 quest Cụ Cú | Deserialize an toàn với default `[]`/`0`; nhận thưởng đúng 1 lần, cộng đúng Tinh Hoa | PASS |
| TC-V8-12 | AC-1..6 | E2E Playwright Desktop `1280×720` & Mobile `844×390` + soi 7 ảnh V8 | 6/6 E2E PASS, 0 console/WebGL errors, 0 mobile overflow, nút `BẬT` >=48px, visual sắc nét | PASS |
