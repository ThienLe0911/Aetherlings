> Status: Draft (Vertical Slice — Chờ Chủ dự án duyệt)

# Spec — V4 Thung Lũng Cổ Thụ (Khám Phá kiểu Ori + Khớp Xương 2-Bone IK / Verlet)

## Goal
Xây dựng **1 thung lũng rừng cổ liên thông ~95m** nơi người chơi điều khiển 3 dạng Ori (chuyển động bằng **khớp xương 2-Bone IK + Verlet physics thật + vệt kiếm quét liên tục**) đi khám phá, đánh Sói 4 chân cũng có **4 chân 2-Bone IK thật**, phá tường gai bí mật, gom đủ **3 Ấn Linh Hồn**, mở khóa **Cổng Cổ Ngữ** và khám phá **Bí ẩn Thánh Địa Ký Ức**.

## Business Context
Theo phản hồi trực tiếp của Chủ dự án sau V3 (`v3-wide-panoramic-vertical-slice`): cắt ảnh tĩnh cho nhảy qua nhảy lại tạo cảm giác giả/đơ, thiếu cơ chế khám phá bí mật chuẩn *Ori*.

## User Stories
- Là người chơi, tôi muốn thấy nhân vật chạy có sải chân nâng gối đạp đất, tai/đuôi/khăn/áo choàng phấp phới có quán tính, mắt biết chớp, tay vung kiếm mượt liên tục nối liền với vệt sáng quét qua không khí.
- Là người chơi, tôi muốn tự do nhảy lên các tầng tán cây cao, phá tường gai ẩn tìm bí mật, đọc 3 Bia Ký Ức để ghép câu chuyện vùng đất, thu thập đủ 3 Ấn Linh Hồn để mở Cổng và chạm vào Trái Tim Ký Ức.

## Functional Requirements
- **FR-1:** Thế giới liên thông `x ∈ [-46, 48]`, **14 bệ rễ cây/đá rêu**, chia 4 vùng tự nhiên (*Bờ Suối Ánh Trăng*, *Hẻm Gai Tối*, *Cổng Bí Mật*, *Thánh Địa Ký Ức*).
- **FR-2:** **Tường Gai phá được** (`x = 4.5`) chặn lối vào hốc bí mật chứa Bia Ký Ức #2 và Ấn #2 (phá bằng 2 nhát chém thường hoặc 1 nhát dạng Hiệp Sĩ Lá).
- **FR-3:** **3 Ấn Linh Hồn** (`seal_1` tầng cao Tây, `seal_2` sau tường gai, `seal_3` do Sói Đầu Đàn canh phía Đông) + **3 Bia Ký Ức** hé lộ cốt truyện vùng đất.
- **FR-4:** **3 Sói Gai Bóng Đêm** (2 thường + 1 Đầu Đàn to hơn) vận hành 4 chân 2-Bone IK thật, cảnh báo vồ, stagger, tan biến khi bị hạ.
- **FR-5:** **Bệ Cổ Ngữ (`x = 27.5`) & Cổng Phong Ấn (`x = 32.0`)**: chặn hoàn toàn cho tới khi đủ `3/3` Ấn; khi kích hoạt sẽ bắn 3 tia sáng giải phong ấn (`1.4s`), mở đường tới **Trái Tim Ký Ức (`x = 41`)** → `mysteryRevealed = true`.
- **FR-6:** `OriSkeletonPainter` (`512×512`) và `WolfSkeletonPainter` (`512×384`) vẽ mượt 100% theo khớp 2-Bone IK, Verlet tail/scarf/cloak, eye blink & continuous blade-history smear trail (không dùng cutout PNG tĩnh cho nhân vật hay quái!).

## Business Rules
- `src/v4/domain/**` thuần TypeScript 100% (không DOM / Three.js).
- Không vượt qua Cổng Phong Ấn khi chưa đủ `3/3` Ấn.
- Tường Gai chặn đường cho đến khi `hp <= 0`.

## Permissions
Không áp dụng.

## Integrations
`Three.js`, Dynamic `CanvasTexture`, môi trường tranh vẽ `public/assets/v3/{bg_forest_wide.jpg,tree_ancient.png,prop_*.png}`.

## Non Functional Requirements
60fps mượt, camera dự đoán hướng nhìn góc rộng (`Z = 22.0`, toggle `V` sang `Z = 14.5`), mobile ngang `>= 48×48px` không tràn ngang.

## Acceptance Criteria
- **AC-1:** Khám phá đủ `x ∈ [-46, 48]`, coyote time `0.1s`, jump buffer `0.1s`, nhảy kép & đáp đủ 14 bệ rễ cây.
- **AC-2:** Tường Gai chặn trước khi vỡ và mở lối sau khi vỡ (`2` hit thường hoặc `1` hit Knight).
- **AC-3:** Cổng Phong Ấn chặn khi `< 3` Ấn, tự khai mở khi tiếp cận Bệ Cổ Ngữ với `3/3` Ấn, chạm Trái Tim Ký Ức bật `mysteryRevealed = true`.
- **AC-4:** Combo 3 đòn, chuyển 3 dạng A/B/C, Wisp bắn tự động (A), Sói 4 chân bị stagger & hạ gục đúng luật.
- **AC-5:** Dải chứng minh 6 khung chuyển động (`v4_motion_proof_strip.png`) thể hiện rõ sải chân IK đổi bên, nhảy co gối, vung tay kiếm & vệt chém liên tục nối liền lưỡi kiếm.

## Out Of Scope
Màn 2+, Boss 2 pha, Save system (chờ Chủ dự án duyệt bản Slice này trước).
