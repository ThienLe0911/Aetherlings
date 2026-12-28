# Validation — Lát V2-1: Thế giới Rừng Cổ Three.js HD-2.5D & 3 Dạng Ori

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V2-1-01 | AC-1 | Chuyển `moonlit -> fox -> knight` khi HP đang 50% | Đổi dạng thành công, tỉ lệ HP giữ ≈ 50%, gọi lại ngay trong `0.35s` bị bỏ qua | Unit | PASS |
| TC-V2-1-02 | AC-2 | Di chuyển đường chéo `(1,1)` trong 0.2s và lao vào biên/cột đá | Quãng đường không vượt tốc độ thẳng; vị trí bị kẹp trong biên & ngoài bán kính cột đá | Unit | PASS |
| TC-V2-1-03 | AC-3 | Nhấn attack 3 lần liên tiếp trong cửa sổ `0.65s`, sau đó đợi `1.0s` đánh tiếp | Combo bước 1→2→3 sát thương tăng dần; sau 1.0s reset về bước 1 | Unit | PASS |
| TC-V2-1-04 | AC-4 | Kích hoạt Dash khi đang bị đòn đánh; so sánh quãng & hồi chiêu `fox` vs `moonlit` | Trong thời gian i-frame HP không giảm; `fox` Dash xa hơn và cooldown ngắn hơn `moonlit` | Unit | PASS |
| TC-V2-1-05 | AC-5 | Dùng Skill 1 ở cả 3 dạng và Skill 2 *Runic Burst* | `moonlit` chém rộng 360°; `fox` bắn `crescent` xuyên quái; `knight` phá khiên mạnh hơn hẳn; Skill 2 tiêu cooldown & gây sát thương vòng tròn | Unit | PASS |
| TC-V2-1-06 | AC-6 | Đặt quái trong tầm, cập nhật 2s ở `moonlit` rồi `fox` | `moonlit` sinh đạn `wisp`; `fox`/`knight` không sinh đạn `wisp` | Unit | PASS |
| TC-V2-1-07 | AC-7 | Mở game trên Chromium Desktop/Mobile trong E2E Lát V2-5 | Canvas 3D hiển thị đầy đủ ánh sáng, cây cổ, cả 3 dạng Ori sắc nét, không lỗi console | Kiểm tay / E2E | PASS |
