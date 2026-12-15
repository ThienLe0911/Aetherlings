# Danh mục Mỹ thuật HD-2D Nature & Âm thanh Chill — Aetherlings (Cập nhật theo ADR-003)

Tài liệu này định nghĩa bảng màu thiên nhiên chân thật, quy chuẩn đồ họa **Cozy Illustrated HD-2D Nature** độ phân giải Retina (`1280×720 × DPR`) và thiết kế âm thanh môi trường thư giãn cho toàn bộ dự án.

---

## 1. Bảng màu Thiên nhiên Hài hòa (*Aether Botanical Palette*)
Tông màu lấy cảm hứng từ rừng thảo nguyên nắng sớm (*Studio Ghibli / Spiritfarer / Cozy Grove*), dùng độ chuyển sắc mềm (gradients), bóng đổ pha lam lạnh và ánh nắng ấm mật ong:

- **Thảm cỏ & Tán lá (Sunlit Meadow & Canopy):** `#1f4037` (bóng tán sâu), `#2f5d47` (lá tầng đáy), `#4a8552` (cỏ nền dịu), `#72b05b` (cỏ đón nắng), `#b7db79` (đầu ngọn cỏ ánh vàng nắng).
- **Dòng suối & Pha lê (Crystal Brook):** `#16537e` (lòng suối sâu), `#2489b5` (mặt nước trong), `#6fd3e8` (ánh sáng khúc xạ caustic), `#dff8ff` (bọt suối & viền đá).
- **Đất đá, Gỗ sồi & Kiến trúc Mộc (Warm Timber & Stone):** `#3b2820` (vỏ gỗ đậm), `#6d4c3d` (gỗ cầu & hàng rào), `#a97c5b` (gỗ sồi ấm), `#d8b78e` (đường đất pha cát), `#e7dcc5` (đá phiến & tường vôi kem), `#b94c3e` → `#d96b43` (ngói đất nung).
- **Ánh sáng Cổ Ngữ & Hoa Dại (Relic Amber & Blossoms):** `#f4a236` (ánh đèn lồng & cổ ngữ), `#ffe885` (hào quang nắng & phấn hoa), `#f48c94` (cánh hoa đào), `#c9a7eb` (hoa oải hương), `#ffffff` (lấp lánh nắng & khói trắng).

---

## 2. Quy chuẩn Đồ họa & Hoạt ảnh Thiên nhiên Thời gian thực (`HD-2D`)
Kết hợp **HD Painted Sprite Assets** lưu tại `public/assets/sprites/` (sinh bởi `scripts/generate-sprites.ts` ở độ phân giải cao cho biểu tượng UI, chân dung/tạo hình Tinh Linh và texture thiên nhiên) với **Real-Time Procedural 2D Canvas Animation**:

| Thành phần | Quy cách Hiển thị Sắc nét (`1280×720 × DPR`) | Hoạt ảnh Thiên nhiên & Tương tác |
|---|---|---|
| **Thảm cỏ & Hoa dại** | Hàng trăm cụm cỏ nhọn vẽ bằng đường cong Bézier có gradient xanh-vàng nắng, trộn đều với hoa cúc trắng, hoa đào, cỏ ba lá (không lộ lưới ô vuông). | Uốn lượn liên tục theo **Sóng Gió (`WindField`)** và **tự động rẽ dạt sang hai bên** khi nhân vật bước hoặc Dash ngang qua. |
| **Cây cổ thụ nhiều tầng** | Thân gỗ có vân vỏ và rễ bám đất, bóng lá loang lổ trên cỏ, nhiều tầng cụm tán lá xếp gối lên nhau với điểm nhấn sáng trên đỉnh. | Tán cây và bóng nắng dưới đất **đung đưa lệch pha êm ái** theo làn gió; thỉnh thoảng thả lá vàng/cánh hoa bay theo gió. |
| **Dòng suối & Bờ đá** | Lòng suối hiện rõ đá cuội nhiều sắc độ dưới lớp nước bán trong suốt, bờ cỏ cong tự nhiên lót đá rêu, cầu gỗ có lan can trụ. | Sóng sáng caustic lấp lánh trôi xuôi dòng, bọt nước dập dềnh quanh đá nhảy suối, lá bèo & lau sậy ven bờ đung đưa. |
| **Nhà gỗ & Viện Nghiên Cứu** | Mái ngói xếp vảy tinh tế, khung gỗ sồi, bồn hoa bậu cửa sổ, ánh đèn ấm tỏa ra từ ô cửa và đèn lồng đứng. | Ống khói nhà gỗ thả **làn khói trắng uốn lượn tan dần** lên trời; mái nhà tự mờ dịu khi nhân vật bước ra phía sau. |
| **Đá Cổ Ngữ / Quả Tinh Linh (`mystery_block`)** | Trụ đá cổ rêu phong khắc ký tự phát sáng ấm hoặc quả cầu Tinh Linh tỏa hào quang (thay thế khối vuông `?` cũ). | Lơ lửng nhịp nhàng với vòng sáng dịu; khi nhảy chạm vào sẽ nảy lên, bừng sáng vòng rune + hạt nắng vàng tỏa rồi chuyển sang đá cổ đã khai mở. |
| **Nhân vật Chính & NPC** | Tỷ lệ minh họa 2D mềm mại (đầu tròn cân đối, tóc nhiều lớp, mắt chớp tự nhiên, trang phục lữ khách có **khăn choàng bay**). | Nhịp thở nhẹ khi đứng yên, chớp mắt ngẫu nhiên, **khăn choàng uốn sóng theo hướng gió & tốc độ chạy/Dash**, co giãn nhẹ khi bật nhảy và tiếp đất. |
| **Khí quyển & Ánh sáng** | Tia nắng xiên xuyên tán lá (Diagonal Sunbeams) bán trong suốt, phấn hoa vàng & cánh hoa bay chậm. | Tia nắng thở nhịp êm ái, đèn lồng bập bùng ánh vàng ấm. |

---

## 3. Thiết kế Âm thanh Chill & Thiên nhiên (Procedural WebAudio Soundscape)
- **Lớp Thiên nhiên Nền (Ambient Nature Bed):** Tiếng gió thổi qua vòm lá (filtered noise dao động êm theo cường độ `WindField`) + tiếng suối chảy dịu nhẹ + tiếng chim hót thưa thoáng xa.
- **Nhạc nền Chill (`bgm_village_breeze` / `bgm_title_horizon`):** Hợp âm rải ấm áp mô phỏng **Kalimba & Guitar Acoustic** nhịp chậm thư thái, hài hòa với lớp âm thanh gió/suối.
- **Hiệu ứng Tương tác (`SFX`):** Tiếng bật nhảy mềm mại (`sfx_jump_boing`), tiếng chuông pha lê cổ ngữ ngân vang (`sfx_qblock_ding`), tiếng đá gõ trầm (`sfx_qblock_empty`), tiếng lật trang/chữ chạy êm tai (`sfx_dialogue_blip`).
