# Validation — V3 Wide Panoramic Vertical Slice

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V3-01 | AC-1 | Chạy quá biên `-20..20`, nhảy + nhảy kép + đáp lên platform `y = 2.4` | Kẹp đúng biên, tối đa 2 lần nhảy trước khi chạm đất, xuyên lên từ dưới và đáp đúng từ trên | Unit | PASS (chờ Chủ dự án duyệt) |
| TC-V3-02 | AC-2 | Thực thi combo `attack1 → attack2 → attack3` theo từng `dt` | Mỗi đòn qua đúng `anticipation → swing → follow_through`, sát thương & phạm vi tăng dần | Unit | PASS (chờ Chủ dự án duyệt) |
| TC-V3-03 | AC-3 | Đổi dạng `moonlit`/`fox`/`knight` và kích hoạt `skill1` | Đổi đúng dạng, kích hoạt đúng xoay 360° / lưỡi liềm xuyên / chém chéo X | Unit | PASS (chờ Chủ dự án duyệt) |
| TC-V3-04 | AC-4 | Dash khi quái tấn công & hạ gục 1 quái *Shadow Briar* | Miễn sát thương trong i-frame; quái stagger khi trúng và tự hồi sinh sau `2.5s` | Unit | PASS (chờ Chủ dự án duyệt) |
| TC-V3-05 | AC-5 | Kiểm tra ảnh chụp `v3_wide_vista_desktop.png`, `v3_slash_form_{a,b,c}.png`, `v3_attack_sequence_strip.png`, `v3_mobile_landscape.png` | Cây cổ thụ & nhân vật mềm mại, không viền tím, góc nhìn rộng đẹp, `0` lỗi console | E2E / Visual | PASS (chờ Chủ dự án duyệt) |
