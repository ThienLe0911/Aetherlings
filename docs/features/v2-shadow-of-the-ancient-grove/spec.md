> Status: Validated (2026-12-28 — Đã qua typecheck, 183/183 unit/QA tests, build, Playwright E2E & visual check)

# Spec Mẹ — Aetherlings V2: Bóng Tối Rừng Cổ (Shadow of the Ancient Grove)

## Goal
Chuyển đổi toàn diện *Aetherlings* từ game thu phục thú theo lượt (V1) sang **game hành động vượt ải 2.5D thời gian thực** trong thế giới rừng cổ u tối huyền bí dựng bằng **Three.js + ánh sáng động + HD-2.5D Ori-inspired Rig**, cho phép chuyển đổi tức thì giữa 3 dạng nhân vật (A/B/C), vượt qua **4 Chương / 12 Ải / 4 Boss 2 giai đoạn** với thời lượng chơi đầy đủ `> 1 giờ`.

## Business Context
- Chủ dự án yêu cầu bỏ hướng thu phục thú, chuyển sang điều khiển trực tiếp nhân vật chính chém/lướt/tung chiêu đánh quái trong bối cảnh thiên nhiên hơi tăm tối, sắc nét, có chiều sâu 3D.
- Chủ dự án đã duyệt mẫu nhân vật lấy cảm hứng từ *Ori* gồm cả 3 dạng A (*Pure Moonlit Spirit*), B (*Spirit Fox Wanderer*), C (*Grove Wisp Knight*) và yêu cầu được đổi dạng linh hoạt.
- Chủ dự án chọn Option 1 (Three.js 3D world + HD-2.5D painted layered rig) và ủy quyền toàn bộ khâu góc nhìn, spec, triển khai, kiểm chứng và auto-push GitHub Pages.

## Luồng tổng & Trải nghiệm
1. **Màn hình tiêu đề** sống động trên nền rừng cổ 3D đang đung đưa, ánh trăng và đom đóm trôi. Người chơi chọn *Chơi mới*, *Tiếp tục* (nếu có `SaveDataV2`), *Chọn ải*, *Cài đặt (VI/EN, Âm thanh, Bloom)*.
2. **Chiến đấu vượt ải (Stages 1-1 → 4-3)**: Di chuyển 360° (`WASD`/Mũi tên/Joystick), tấn công combo 3 đòn (`Space`/`J`/Chuột trái/Nút Đánh), lướt bất tử (`Shift`/`K`/Nút Lướt), Kỹ năng riêng của Dạng (`E`/`U`/Nút S1), Kỹ năng Bùng Nổ Cổ Ngữ (`R`/`I`/Nút S2), Bình Hồi Máu (`F`/Nút Bình), Đổi Dạng (`1`/`2`/`3`/`Q`/Nút Dạng).
3. **Sóng quái → Cổng Ánh Sáng**: Đánh sạch toàn bộ đợt quái trong ải sẽ mở Cổng Rừng và cho phần thưởng *Tinh Hoa Ánh Sáng* (*Light Essences*), dẫn sang Lửa Trại (*Bonfire*) nâng cấp chỉ số hoặc vào ải tiếp theo.
4. **Boss cuối mỗi chương (1-3, 2-3, 3-3, 4-3)**: Có 2 giai đoạn (`HP <= 50%` chuyển pha, nổi khiên cổ ngữ phá bằng *Cross-Slash* của Knight hoặc *Runic Burst*). Đánh bại Boss Chương 4 (*Aetherion Reborn*) mở màn Kết thúc Chiến thắng & New Game+ / chơi lại ải.

## Quy tắc nghiệp vụ dùng chung (áp dụng mọi lát V2)
1. **3 Dạng nhân vật sống động (Live Form Switching, hồi chiêu 0.35s để chống spam vô nghĩa):**
   - `moonlit` (A — Pure Moonlit Spirit): HP chuẩn, SPD `1.0x`, ATK `1.0x`, DEF `1.0x`, **Wisp Companion** tự động bắn tia sáng mỗi `1.6s` vào quái gần nhất trong tầm. Skill 1: *Acrobatic Slash* (xoay vòng kiếm ánh trăng 360° rộng).
   - `fox` (B — Spirit Fox Wanderer): HP `0.88x`, SPD `1.24x`, ATK `1.08x`, DEF `0.88x`, Dash xa hơn `1.35x` & giảm hồi Dash `30%`. Skill 1: *Dashing Lunge / Crescent Wave* (lướt phóng lưỡi liềm ánh sáng xuyên mục tiêu).
   - `knight` (C — Grove Wisp Knight): HP `1.22x`, SPD `0.88x`, ATK `1.12x`, DEF `1.35x`, Phá khiên gấp `2.2x`. Skill 1: *Cross-Slash* (chém chữ X kép xuyên giáp, sát thương phá khiên cao).
2. **Đồ họa & Góc nhìn (ADR-006):** Camera 3D góc nghiêng ~44° bám mượt theo người chơi; bảng màu u tối huyền bí (xanh chàm, rêu đêm, ánh trăng bạc, cyan phát sáng, lửa trại hổ phách) nhưng độ tương phản rõ để nhân vật và vòng cảnh báo luôn nổi bật.
3. **Nền tảng & Chất lượng:**
   - Logic `src/v2/domain/**` thuần TypeScript (0 import DOM / Three.js).
   - Không dùng `innerHTML` với dữ liệu động; mọi DOM UI dùng `createElement` + `textContent`.
   - Đáp ứng Desktop (`1280×720`) và Mobile (`390×844` dọc & `844×390` ngang): không tràn ngang, nút cảm ứng `>= 48×48px`.
   - Tương thích đường dẫn con GitHub Pages (`base: './'`).
4. **Cấu trúc 4 Chương / 12 Ải (> 1 giờ):**
   - Chương 1 — *Rừng Đom Đóm Tối* (`1-1`, `1-2`, Boss `1-3`: *Hollow Stag-Lord*).
   - Chương 2 — *Đầm Bào Tử Cổ* (`2-1`, `2-2`, Boss `2-3`: *Spore Sovereign*).
   - Chương 3 — *Di Tích Rêu Xưa* (`3-1`, `3-2`, Boss `3-3`: *Runic Colossus*).
   - Chương 4 — *Đền Bóng Tối Aetherion* (`4-1`, `4-2`, Boss `4-3`: *Aetherion Reborn*).

## Danh sách Lát cắt & Thứ tự giao
| Lát | Tên | Mục tiêu một dòng | Phụ thuộc |
|---|---|---|---|
| V2-1 | `slice-v2-1-threejs-dark-nature-and-ori-forms` | Dựng thế giới rừng cổ Three.js HD-2.5D, 3 dạng Ori A/B/C, di chuyển, combo 3 đòn, Dash, 2 Skill & Wisp | ADR-006 |
| V2-2 | `slice-v2-2-enemies-waves-and-12-stages` | 4 loài quái AI có vòng cảnh báo, 4 Chương / 12 Ải, đợt quái, rơi Tinh Hoa & Cổng qua ải | V2-1 |
| V2-3 | `slice-v2-3-four-phased-bosses-and-bonfire-upgrades` | 4 Boss 2 giai đoạn có khiên cổ ngữ & hệ thống Lửa Trại nâng cấp 5 chỉ số | V2-2 |
| V2-4 | `slice-v2-4-save-v2-story-audio-and-mobile-hud` | `SaveDataV2` (export/import/chống hỏng), âm thanh WebAudio u tối, song ngữ VI/EN, HUD/Mobile UI & Controller | V2-3 |
| V2-5 | `slice-v2-5-e2e-review-qa-and-deploy` | Playwright E2E Desktop/Mobile, kiểm tra ảnh chụp thực tế, Review & QA độc lập, build & đẩy GitHub Pages | V2-4 |

## Permissions, Integrations & NFR (tóm tắt cấp mẹ)
- Lưu trữ cục bộ `localStorage` dưới key `aetherlings_v2_save_v1` (không đè save V1 `aetherlings_save_v1`).
- FPS mục tiêu 60fps trên Desktop, mượt trên Mobile (giới hạn `devicePixelRatio <= 2`, pool particles vừa phải).
- Out of Scope V2.0: multiplayer online, mua hàng thật, backend server, model GLB ngoài.
