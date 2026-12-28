# Validation — V4/V4.5 Thung Lũng Cổ Thụ

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V4-01 | AC-1 | Chạy `[-46, 48]`, test coyote time + jump buffer + nhảy kép + đáp bệ với trọng lực `22.0` | Đúng biên, nhảy mượt không hụt phím, đáp bệ 1 chiều chính xác | Unit | PASS (V4.5, 191/191) |
| TC-V4-02 | AC-2 | Lao vào Tường Gai trước và sau khi chém vỡ | Trước khi vỡ bị chặn ở `x < 4.5`; vỡ sau 2 hit thường hoặc 1 hit Knight thì đi qua được | Unit | PASS (V4.5, 191/191) |
| TC-V4-03 | AC-3 | Lao vào Cổng với `0/3`, rồi gom đủ `3/3` Ấn, kích hoạt Bệ, chạy tới Trái Tim Ký Ức | Cổng chặn khi `< 3`, mở sau `1.4s` khi đủ `3/3`, chạm Trái Tim bật `mysteryRevealed = true` | Unit | PASS (V4.5, 191/191) |
| TC-V4-04 | AC-4 | Combo 3 đòn, đổi dạng A/B/C, kiểm tra Wisp và hạ Sói 4 chân | Combo tăng sát thương, Wisp chỉ bắn ở dạng A, Sói stagger & bị KO đúng luật | Unit | PASS (V4.5, 191/191) |
| TC-V4-05 | AC-5 | Kiểm tra `v45_spine_parts_proof.jpg`, `v4_wide_exploration.png`, `v4_motion_proof_strip.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v4_wolf_combat.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png` | 39 mảnh vẽ tay ghép mượt không hở khớp/cạnh vuông, camera siêu rộng `Z=31.5`, Cổng Cổ Ngữ phủ rêu, E2E `2/2` (`22.0s`), `0` lỗi console | E2E / Visual | PASS (V4.5 — chờ Chủ dự án duyệt) |

## Lịch sử CHG V4.5 (2026-12-28)
- Thay `OriSkeletonPainter`/`WolfSkeletonPainter` (vector Canvas2D) bằng **GPU Three.js Spine/Live2D Multi-Part Painted Sprite Rigs** (`OriSpineRig` + `WolfSpineRig`, 39 mảnh cắt từ artwork đã duyệt).
- Giảm tốc độ & trọng lực *Ori* ~35% (`gravity: 36 -> 22`, `moveSpeed: 6.4/7.8/5.6`, windup Sói `0.52 -> 0.68s`).
- Mở rộng camera mặc định từ `Z = 22.0` ra **`Z = 31.5`** (`fov = 40°`, `Siêu Rộng [V]`) & mở rộng rừng cổ thụ (`18.5–25.5m`) + lớp dương xỉ tiền cảnh.
- Nâng cấp texture Cổng Cổ Ngữ & Bia Đá phủ rêu + tối ưu `step()` debug render khung cuối (`22.0s` toàn bộ E2E V4.5).
- Lưu ý: 4 test E2E cũ của V2/V3 không chạy ở `main.ts` hiện tại vì ứng dụng đang trỏ vào V4.5; toàn bộ 36 file unit test (`191/191`) vẫn xanh 100%.
