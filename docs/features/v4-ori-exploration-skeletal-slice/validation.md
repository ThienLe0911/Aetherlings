# Validation — V4 Thung Lũng Cổ Thụ

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V4-01 | AC-1 | Chạy `[-46, 48]`, test coyote time + jump buffer + nhảy kép + đáp bệ | Đúng biên, nhảy mượt không hụt phím, đáp bệ 1 chiều chính xác | Unit | PASS (chờ Chủ dự án duyệt) |
| TC-V4-02 | AC-2 | Lao vào Tường Gai trước và sau khi chém vỡ | Trước khi vỡ bị chặn ở `x < 4.5`; vỡ sau 2 hit thường hoặc 1 hit Knight thì đi qua được | Unit | PASS (chờ Chủ dự án duyệt) |
| TC-V4-03 | AC-3 | Lao vào Cổng với `0/3`, rồi gom đủ `3/3` Ấn, kích hoạt Bệ, chạy tới Trái Tim Ký Ức | Cổng chặn khi `< 3`, mở sau `1.4s` khi đủ `3/3`, chạm Trái Tim bật `mysteryRevealed = true` | Unit | PASS (chờ Chủ dự án duyệt) |
| TC-V4-04 | AC-4 | Combo 3 đòn, đổi dạng A/B/C, kiểm tra Wisp và hạ Sói 4 chân | Combo tăng sát thương, Wisp chỉ bắn ở dạng A, Sói stagger & bị KO đúng luật | Unit | PASS (chờ Chủ dự án duyệt) |
| TC-V4-05 | AC-5 | Kiểm tra `v4_motion_proof_strip.png`, `v4_wide_exploration.png`, `v4_wolf_combat.png`, `v4_gate_awakening.png`, `v4_forms_showcase.png`, `v4_mobile_landscape.png` | Chuyển động khớp 2-Bone IK mềm mại, vệt kiếm nối liền lưỡi kiếm, khung cảnh Ori sâu đẹp, `0` lỗi console | E2E / Visual | PASS (chờ Chủ dự án duyệt) |
