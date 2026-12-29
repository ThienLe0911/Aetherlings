# Asset Credits & Attributions

Aetherlings V7.0 sử dụng các mô hình 3D do nghệ sĩ cộng đồng chia sẻ miễn phí trên Sketchfab và được tinh chỉnh màu sắc/ánh sáng/tỷ lệ trong Blender 5.3 để hòa hợp với thế giới rừng cổ *Thung Lũng Cổ Thụ*:

1. **"KAI" — The Little Fox Warrior (Animated)**
   - **Tác giả:** Realidad Aumentada Empezando Desde Cero
   - **Nguồn:** https://sketchfab.com/3d-models/kai-the-little-fox-warrior-animated-aa56e447b578470b8d6b1b9587fd29ac
   - **Giấy phép:** CC Attribution 4.0 (CC-BY 4.0)
   - **Biến đổi trong Aetherlings:** Chuẩn hóa kích thước/hướng, nén texture 1024px JPEG, tạo hai biến thể màu **Nguyệt Linh** (`hero_kai_moonlit.glb`) và **Hộ Vệ Rừng** (`hero_kai_verdant.glb`).

2. **Phoenix Bird**
   - **Tác giả:** NORBERTO-3D
   - **Nguồn:** https://sketchfab.com/3d-models/phoenix-bird-844ba0cf144a413ea92c779f18912042
   - **Giấy phép:** CC Attribution 4.0 (CC-BY 4.0)
   - **Biến đổi trong Aetherlings:** Đổi toàn bộ bảng màu lông từ vàng/tím/đỏ sang **Bạc Ánh Trăng & Lam Sương Dịu** chuẩn *Ori* (`hero_phoenix_moonlit.glb`), giữ nguyên độ trong suốt lông cánh và chu kỳ vỗ cánh `Take 001`.

3. **Hell Wolf**
   - **Tác giả:** Fubbi
   - **Nguồn:** https://sketchfab.com/3d-models/hell-wolf-551f8788eb3f4b09b644ddf9b6f76db8
   - **Giấy phép:** CC Attribution 4.0 (CC-BY 4.0)
   - **Biến đổi trong Aetherlings:** Tối ưu kích thước texture và đổi màu bản đồ phát sáng (`emissive`) từ đỏ cam sang **Tím Chạng Vạng / Ngọc Bóng Đêm** (`wolf_hell_briar.glb`), giữ nguyên toàn bộ rig & animation `Take 001`.

4. **Âm thanh & Nhạc nền (`ForestAudioEngine`)**
   - Tổng hợp thủ tục hoàn toàn bằng Web Audio API trong `src/v4/engine/forestAudio.ts` (felt piano + đàn hạc Celtic + stereo convolution reverb + gió rừng hồng nhiễu LFO) — không phụ thuộc file bản quyền bên ngoài.
