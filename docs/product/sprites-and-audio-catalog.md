# Danh mục Mỹ thuật Sprite & Âm thanh — Aetherlings

Tài liệu này quy định bảng màu, kích thước sprite, quy tắc đổ bóng pixel hiện đại và danh mục âm thanh để toàn bộ tài nguyên trong `public/assets/sprites/` đồng nhất, sắc nét, không mang cảm giác lỗi thời.

---

## 1. Bảng màu Chuẩn 32 Màu (*Aether Modern Pixel Palette*)
Lấy cảm hứng từ thẩm mỹ *Sea of Stars / Endesga-32*, sử dụng viền tối pha sắc tím than (`#181425`) thay vì màu đen thuần (`#000000`) và dịch chuyển sắc độ (hue-shifting: vùng sáng ngả vàng ấm, vùng tối ngả lam/tím mát):

- **Nhóm Nền tối & Viền (Deep Shadows & Outlines):** `#181425`, `#262b44`, `#3a4466`, `#5a6988`
- **Nhóm Thảo Nguyên & Rừng Phát Quang (Lush Greens & Teals):** `#193c3e`, `#265c42`, `#3e8948`, `#63c74d`, `#a8e6cf`
- **Nhóm Nước Biển, Pha Lê & Bầu Trời (Crisp Blues & Cyans):** `#124e89`, `#0095e9`, `#2ce8f5`, `#c0cbdc`
- **Nhóm Đất Đá, Gỗ Ấm & Làng Mạc (Warm Earth & Timber):** `#3f2832`, `#733e39`, `#ad7757`, `#e4a672`, `#ead4aa`
- **Nhóm Hỏa, Lửa Trại & Khối Bí Ẩn `?` (Vibrant Fire & Gold):** `#9e2835`, `#e43b44`, `#f77622`, `#feae34`, `#fee761`
- **Nhóm Quang, Nấm Phát Sáng & Aether (Mystic Violet & Pearl):** `#68386c`, `#b55088`, `#f6757a`, `#ffffff`

---

## 2. Quy chuẩn Kỹ thuật Sprite Sheets (`public/assets/sprites/`)
Toàn bộ sprite được sinh bằng pipeline `scripts/generate-sprites.ts` ra file **`.png` thật + `.atlas.json`** lưu cố định trong kho mã để dễ kiểm tra trực quan và mở rộng về sau:

| Tên Sprite Sheet | Kích thước Frame | Các trạng thái Animation | Ghi chú thẩm mỹ |
|---|---|---|---|
| `tileset_overworld.png` | `16×16 px` | Cỏ, hoa đung đưa (3f), nước suối lấp lánh (4f), đường đá, cầu gỗ, gờ đá nhảy, mái ngói, nấm phát sáng (3f), pha lê, bậc đá núi, Cổng Cổ Đại | Có autotile viền cỏ-đất và bóng chân tường mềm |
| `objects_interactive.png` | `16×16` & `24×24 px` | Khối `?` vàng lấp lánh (4f) + trạng thái đã húc, Rương đóng/mở, Lửa trại cháy (4f), Công tắc lún, Đá Hồi Phục Aether (4f), Bụi cỏ rung | Khối `?` có hiệu ứng nảy trục Z mượt khi chạm |
| `characters_sheet.png` | `20×24 px` | Nhân vật chính: `idle` (2f), `walk` 4 hướng (4f), `dash` nghiêng người (2f), `jump` (2f); Giáo sư Linh, Y tá/Chủ quán Trà, Lữ khách, 3 Thủ Lĩnh Đền, Hộ Pháp | Có bóng elip bán trong suốt tách rời dưới chân |
| `creatures_sheet.png` | `40×40 px` (Battle) & `16×16 px` (Mini Icon) | Toàn bộ **24 loài Tinh Linh**: mỗi loài có `idle_breathe` (2f), `attack_lunge` (1f), `hit_flash` (1f) và icon đội hình | Đổ bóng 4 cấp độ màu, silhouette đặc trưng từng loài, không dùng hình khối đơn điệu |
| `vfx_and_ui_icons.png` | `16×16` & `32×32 px` | Ngọc Aether bay/lắc 3 nhịp/khóa sao, Chém lửa, Tia nước, Lá xoáy, Sét giáng, Đá chấn, Hào quang Aether, Hạt bụi Dash, Vòng sao Lên cấp | Kết hợp hạt particle động lúc runtime |

---

## 3. Thiết kế Âm thanh & Nhạc nền (Procedural WebAudio Engine)
Để game không bị nặng file MP3 và không vướng bản quyền nhưng vẫn có hồn cảm xúc rõ rệt giữa **Pha Căng** và **Pha Nghỉ**:

### Nhạc nền (8 BGM Tracks)
1. `bgm_title_horizon`: Giai điệu arpeggio pha lê trong trẻo mở màn.
2. `bgm_village_breeze` *(Khoảng nghỉ 0)*: Nhịp 3/4 nhẹ nhàng, âm sắc sáo gỗ & guitar chiptune ấm áp.
3. `bgm_campfire_lullaby` *(Khoảng nghỉ 1 & 3)*: Tempo chậm `72 BPM`, tiếng lửa tí tách nhẹ và hợp âm thư giãn.
4. `bgm_harbor_teahouse` *(Khoảng nghỉ 2)*: Giai điệu phố cảng tươi sáng, thư thái.
5. `bgm_emerald_journey`: Nhịp phiêu lưu hào hứng cho Đồng cỏ & Đèo ven biển.
6. `bgm_mystic_cavern`: Âm hưởng huyền bí có tiếng vọng nhẹ cho Rừng Nấm & Hang Pha Lê.
7. `bgm_wild_clash`: Nhịp chiến đấu sôi động `138 BPM` tôn cảm giác bấm căn nhịp Action Command.
8. `bgm_shrine_showdown`: Nhạc đấu Thủ Lĩnh Đền & Đỉnh Phong Ấn kịch tính, dồn dập.

### Hiệu ứng Âm thanh (16 SFX Cues)
- **Overworld:** `sfx_step_grass`, `sfx_dash_whoosh`, `sfx_jump_boing`, `sfx_qblock_ding` (tiếng húc khối `?` giòn tai), `sfx_switch_clack`, `sfx_heal_chime`, `sfx_portal_transition`.
- **Battle & UI:** `sfx_ui_cursor`, `sfx_ui_confirm`, `sfx_timing_perfect` (âm vang kim sáng rõ khi căn nhịp trúng tâm), `sfx_timing_good`, `sfx_hit_super`, `sfx_hit_normal`, `sfx_orb_wobble`, `sfx_orb_caught_fanfare`, `sfx_evolution_ascend`.
