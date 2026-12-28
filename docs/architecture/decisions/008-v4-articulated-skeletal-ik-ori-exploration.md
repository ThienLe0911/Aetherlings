# ADR 008: V4 True Articulated Skeletal Animation (2-Bone IK + Verlet) & Ori-Style Exploration Loop

- Status: Proposed (Chờ Chủ dự án duyệt qua bản Vertical Slice "Thung Lũng Cổ Thụ")
- Date: 2026-12-28
- Người đề xuất: PM / Agent (theo phản hồi trực tiếp của Chủ dự án sau V3)

## Context
Chủ dự án phản hồi bản V3 vẫn có cảm giác "ghép tấm hình rồi cho nhảy qua nhảy lại", animation đòn đánh cứng nhắc không liền mạch, và cơ chế đấu trường không phải trải nghiệm mong muốn. Chủ dự án yêu cầu:
1. **Chuyển động nhân vật & quái phải mềm mại, liền mạch thực sự** (khớp xương động, chân tay sải bước, đầu/tai/đuôi/khăn/áo choàng có quán tính, vệt kiếm nối liền lưỡi kiếm đang vung).
2. **Cơ chế chơi chuẩn Ori:** vừa **khám phá** bản đồ liên thông có bí mật, gặp quái tuần tra, **phá chướng ngại ẩn**, gom **Ấn Linh Hồn**, **mở khóa Cổng Cổ Ngữ** để khám phá bí ẩn vùng đất.

## Options
1. **Option A (Đề xuất):** Hệ thống **Dynamic 2-Bone IK + Verlet Chain Skeletal Painter** vẽ mượt từng khung `60fps` lên Retina `CanvasTexture` (`512×512` cho Ori A/B/C và `512×384` cho Sói 4 chân) đặt trong **thế giới khám phá 2.5D parallax ~95m** (*Thung Lũng Cổ Thụ*) với nền rừng/cây/rễ cây/nấm hội họa từ V3.
2. **Option B:** Tiếp tục cắt ghép PNG tĩnh (đã chứng minh cứng và bị Chủ dự án từ chối).

## Decision
Triển khai **Option A** trong `src/v4/` (giữ nguyên `src/v1..v3` và toàn bộ 187 unit tests). `src/v4/domain/**` thuần TypeScript 100%, không import DOM hay Three.js.

## Consequences
- Không dùng cutout PNG tĩnh cho nhân vật hay quái nữa; mọi khung đều là chuyển động khớp xương 2-Bone IK & Verlet liên tục.
- Bổ sung loop khám phá thực thụ: 14 bệ rễ cây, 1 tường gai phá được, 3 Bia Ký Ức, 3 Ấn Linh Hồn, Bệ Cổ Ngữ mở Cổng Phong Ấn và Trái Tim Ký Ức ở Thánh Địa phía Đông.
