# Tầm nhìn Sản phẩm — Aetherlings (Đảo Tinh Linh)

## 1. Tuyên ngôn Tầm nhìn (Product Vision)
**Aetherlings** là tựa game nhập vai khám phá & huấn luyện sinh vật 2D góc nhìn top-down 2.5D mang phong cách **HD-Pixel hiện đại** (kết hợp chiều sâu sưu tầm/chiến thuật của *Pokémon* với cảm giác vận động linh hoạt, tương tác bản đồ sống động và nhịp chiến đấu phản xạ kiểu *Mario & Luigi RPG*).

Trò chơi chạy mượt **60fps** trực tiếp trên cả **Máy tính (Bàn phím/Chuột)** lẫn **Điện thoại (Cảm ứng đa điểm)**, hỗ trợ **Song ngữ Tiếng Việt / Tiếng Anh tức thì**, và cho phép **lưu/đồng bộ tiến trình xuyên thiết bị**.

---

## 2. Bốn Trụ cột Trải nghiệm (Core Pillars)

### Trụ cột 1: Khám phá Sống động (Tactile Mario-Inspired Overworld)
- Thế giới bản đồ không phẳng lì: người chơi có thể **Chạy lướt (Dash)** tạo làn bụi pixel, **Nhảy (Jump trục Z)** vượt bậc đá, khe suối, bệ gỗ nổi với bóng đổ co giãn theo độ cao, và **Húc/Kích hoạt Khối Bí Ẩn (`?` Block)** hoặc công tắc cổ đại để mở cầu, tìm vật phẩm ẩn.
- Bụi cỏ rung lắc khi bước qua, hoa phát sáng về chiều tà, nước suối lấp lánh frame-by-frame.

### Trụ cột 2: Chiến đấu Theo lượt Có Nhịp Điệu (Rhythmic Turn-Based Combat)
- Giữ chiều sâu chiến thuật khắc chế 6 nguyên tố, phối hợp đội hình tối đa 4 Tinh Linh mang theo (và kho lưu trữ không giới hạn), quản lý năng lượng/vật phẩm.
- Bổ sung **Action Command (Căn nhịp kiểu Mario RPG)**: khi tung đòn hoặc khi đối phương lao tới, một vòng nhịp sáng thu hẹp hiển thị trực quan — bấm đúng điểm vàng giúp tung đòn **Tuyệt Hảo (Perfect ×1.25 sát thương)** hoặc **Đỡ Đòn (Guard giảm 35% sát thương nhận)**.
- Có tùy chọn **Chế độ Căn Nhịp Thư Giãn (Relaxed Timing / Auto-Assist)** trong Cài đặt để người chơi tự điều chỉnh cường độ khi muốn thư giãn.

### Trụ cột 3: Nhịp điệu "Căng — Chùng" Hài Hòa (Tension & Breathing Rooms)
Để hành trình **Phần 1 kéo dài trên 60–90 phút** luôn cuốn hút mà không gây mỏi mệt, bản đồ và kịch bản được thiết kế theo nhịp sóng:
- **Pha Căng (Exploration & Shrine Trial ~15–20 phút):** Vượt địa hình nhiều tầng, giải đố công tắc/cầu nước, đối đầu Tinh Linh hoang dã/Huấn luyện viên và Thủ Lĩnh Đền.
- **Pha Nghỉ (Breathing Rooms / Rest Havens ~5–8 phút):** Giữa mỗi vùng thử thách luôn có một không gian ấm áp, an toàn tuyệt đối (không quái vật, nhạc nền acoustic êm dịu, ánh đèn vàng hoặc lửa trại bập bùng):
  1. *Làng Khởi Nguyên* — bình yên bên hiên nhà và dòng suối nhỏ.
  2. *Trạm Lửa Trại Lữ Khách* — ngồi nghỉ bên đống lửa, hồi phục miễn phí, nghe kể truyền thuyết đảo và ngắm đom đóm.
  3. *Thị Trấn Hải Đăng & Quán Trà Tinh Linh* — dạo phố cảng, mua sắm, trò chuyện nhận nhiệm vụ phụ nhẹ nhàng.
  4. *Ốc Đảo Suối Nước Nóng Trên Cao* — ngâm suối hồi sức, tăng độ gắn kết với Tinh Linh trước chặng leo đỉnh núi cuối cùng.

### Trụ cột 4: Thẩm mỹ "Modern Crisp Retro" (Sắc nét, Hợp thị hiếu, Không quê mùa)
- **Không dùng màu RGB chói gắt kiểu thập niên 80** và **không scale nhòe (blurry bilinear)**.
- Khung hình thế giới render ở độ phân giải gốc `480×270` (chuẩn 16:9 widescreen pixel art hiện đại), phóng đại nguyên bội sắc cạnh kết hợp:
  - Bảng màu **32 sắc độ hài hòa** (tông màu ấm/lạnh có độ tương phản dịu mắt kiểu *Sea of Stars / Eastward*).
  - Lớp **ánh sáng môi trường mềm (Ambient Vignette & Glow)** quanh đom đóm, ngọn đuốc, khối tinh thể và đòn đánh nguyên tố.
  - **Giao diện HUD & Font chữ độ phân giải cao (Crisp HD UI Overlay)** hỗ trợ đầy đủ dấu Tiếng Việt rõ nét trên cả màn hình Retina và điện thoại nhỏ.
  - Chuyển cảnh **Iris Wipe / Smooth Fade** mượt 60fps, thanh máu/EXP nội suy (tween) êm ái, hiệu ứng hit-stop `60ms` tạo lực đòn đầm chắc.

---

## 3. Quy mô Phần 1 & Lộ trình Mở rộng Phần 2+

### Phần 1: *Phong Ấn Đảo Tinh Linh (Island Awakening)* — Thời lượng mục tiêu: 65–95 phút
- **10 Khu vực bản đồ liên thông** qua 3 quần xã sinh thái (Thảo Nguyên & Rừng Phát Quang → Cảng Biển & Hang Pha Lê Thủy Triều → Đèo Cao Nguyên, Suối Nước Nóng & Đỉnh Phong Ấn).
- **24 Loài Tinh Linh** (3 dòng khởi đầu × 2 bậc tiến hóa; 15 loài bản địa/hiếm qua 3 vùng; 3 Tinh Linh Thủ Lĩnh/Cổ Đại) thuộc **6 Hệ Nguyên Tố**.
- **3 Đền Thử Thách Nguyên Tố + 1 Trận Quyết Chiến Đỉnh Phong Ấn**, kèm hệ thống Nhiệm vụ chính, 6 Nhiệm vụ phụ và Sổ tay **AetherDex**.

### Chừa sẵn Cơ chế & Hook cho Phần 2+ (Future Expansion Hooks)
Kiến trúc dữ liệu và kịch bản Phần 1 chừa sẵn các điểm nối rõ ràng mà không để lại tính năng dở dang:
1. **Cánh Cổng Cổ Đại Phương Bắc (Northern Astral Gate):** Sau khi phá đảo Phần 1, người chơi nhận được *Mảnh Ấn Ký Tinh Vân 1/3* và có thể đến khảo sát Cánh Cổng Phương Bắc — nơi ghi nhận trạng thái `part1Cleared = true` trong file save để mở thẳng sang lục địa mới ở Phần 2.
2. **Khe Kỹ năng Thức Tỉnh & Tiến hóa Bậc 3:** Schema dữ liệu Tinh Linh đã định nghĩa sẵn trường `awakeningSlot` và `stage3EvolutionCondition` (đang khóa ở giới hạn cấp Phần 1 là Lv.30).
3. **Hệ thống Lai tạo / Nông trại Tinh Linh (Sanctuary Ranch):** Khu đất trống bên cạnh Viện Nghiên Cứu ở Làng Khởi Nguyên có NPC Kiến Trúc Sư hẹn mở khu Trại Tinh Linh ở bản cập nhật kế tiếp.
