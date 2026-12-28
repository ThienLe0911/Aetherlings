> Status: Draft (Vertical Slice — Chờ Chủ dự án duyệt hình ảnh & animation)

# Spec — V3 Wide Panoramic Ori-Style Vertical Slice

## Goal
Dựng **1 lát cắt dọc (vertical slice)** nhỏ nhưng đạt chuẩn mỹ thuật & độ mượt animation cao theo đúng phong cách *Ori* đã duyệt: **góc nhìn rộng 2.5D side-scroll parallax**, cây cổ thụ hội họa đung đưa mềm mại, nhân vật khớp xương (articulated rig + Verlet physics cho đuôi/khăn/áo choàng), combo chém 3 nhịp + tuyệt chiêu riêng của cả 3 dạng A/B/C kèm dải smear-arc mượt mà.

## Business Context
Phản hồi của Chủ dự án sau V2: hình ảnh trong game quá đơ, cây thô, animation cứng so với concept sheet đã duyệt (`ori_character_redesign_1798450154478.jpg`). Cần làm 1 khu vực nhỏ thật đẹp với góc rộng hơn để duyệt trước khi nhân rộng toàn game.

## User Stories
- Là Chủ dự án, tôi muốn đi lại, nhảy kép, lướt, đổi cả 3 dạng A/B/C và đánh thử combo 3 đòn + chiêu E trong 1 khoảng rừng cổ rộng tuyệt đẹp.
- Là Chủ dự án, tôi muốn bật/tắt góc rộng ↔ cận cảnh (`V`) và bấm `Demo Đòn Đánh` để quan sát kỹ độ mềm mại của đòn đánh.

## Functional Requirements
- **FR-1:** Khoảng rừng rộng `x ∈ [-20, 20]`, mặt đất `y = 0`, 3 bậc rễ cây rêu (`y = 2.4`, `y = 4.2`) cho phép nhảy xuyên từ dưới lên.
- **FR-2:** Di chuyển trái/phải có gia tốc/giảm tốc mượt, nhảy & nhảy kép xoay nhào, squash-and-stretch khi tiếp đất, lướt i-frames (`Shift`/`K`).
- **FR-3:** 3 dạng Ori A/B/C đổi tức thì (`1`/`2`/`3`/`Q`, hồi `0.25s`).
- **FR-4:** Chuỗi combo 3 đòn (`attack1 → attack2 → attack3`) có đủ 3 pha `anticipation → swing → follow_through` + `skill1` (`E`) riêng từng dạng:
  - A (`moonlit`): *Acrobatic 360° Spin Slash* + Wisp bay quanh.
  - B (`fox`): *Dashing Crescent Lunge* + sóng lưỡi liềm xuyên phá + khăn Verlet.
  - C (`knight`): *Twin-Dagger Cross-Slash X* + áo choàng lá cổ ngữ đung đưa.
- **FR-5:** 2 quái *Shadow Briar* hội họa đi tuần, cảnh báo vồ, chịu knockback/stagger/hit-flash và tự hồi sinh sau `2.5s` để test combo liên tục.
- **FR-6:** Camera góc rộng mặc định (`fov: 38°`, `Z = 21.5`) và nút đổi sang cận cảnh (`Z = 15.5`).

## Business Rules
- `src/v3/domain/**` 100% TypeScript thuần (không DOM / Three.js).
- Tài nguyên tách nền không còn viền magenta.
- Không cháy sáng bloom (`strength <= 0.28`, `threshold >= 0.82`).

## Permissions
Không áp dụng.

## Integrations
`Three.js` + GLSL wind shader + `public/assets/v3/*` + Python `PIL`/`numpy` extractor.

## Non Functional Requirements
60fps mượt trên Desktop, mobile landscape không tràn ngang (`>= 48×48px`), `0` lỗi console/WebGL.

## Acceptance Criteria
- **AC-1:** Ranh giới `x ∈ [-20, 20]`, nhảy, nhảy kép và đáp bậc rễ cây một chiều hoạt động đúng.
- **AC-2:** Cả 3 đòn combo đi qua đúng pha `anticipation → swing → follow_through` và nối combo mượt.
- **AC-3:** Cả 3 dạng A/B/C chuyển đổi tức thì và tung đúng `skill1` đặc trưng.
- **AC-4:** Dash tạo i-frames, quái nhận sát thương/stagger và tự hồi sinh sau `2.5s`.
- **AC-5:** Ảnh chụp E2E rộng & chuỗi 4 khung đòn đánh mượt, cây cổ thụ hội họa tách nền sạch, không viền tím, không cháy sáng.

## Out Of Scope
12 ải chiến dịch, Boss 2 pha, SaveDataV2, Bonfire Upgrades (chờ duyệt lát cắt này trước).
