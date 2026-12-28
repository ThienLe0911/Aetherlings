> Status: Draft (Vertical Slice V4.5 — Chờ Chủ dự án duyệt)

# Spec — V4/V4.5 Thung Lũng Cổ Thụ (Khám Phá kiểu Ori + Spine/Live2D Painted Multi-Part Rig)

## Goal
Xây dựng **1 thung lũng rừng cổ liên thông ~95m** nơi người chơi điều khiển 3 dạng Ori (chuyển động bằng **hệ thống xương Spine/Live2D GPU Three.js lắp từ 39 mảnh vẽ tay tách rời + biến dạng đỉnh mesh Live2D + dải vệt kiếm 3D ribbon**) đi khám phá với **nhịp độ *Ori* êm ái**, **camera siêu rộng `Z = 31.5`**, đánh Sói 4 chân cũng là **rig 7 mảnh vẽ tay**, phá tường gai bí mật, gom đủ **3 Ấn Linh Hồn**, mở khóa **Cổng Cổ Ngữ** và khám phá **Bí ẩn Thánh Địa Ký Ức**.

## Business Context
Theo phản hồi trực tiếp của Chủ dự án sau V3 (`v3-wide-panoramic-vertical-slice`) và V4.0:
- Sau V3: cắt 1 tấm ảnh tĩnh cho nhảy qua nhảy lại tạo cảm giác giả/đơ, thiếu cơ chế khám phá bí mật chuẩn *Ori*.
- Sau V4.0: cảnh cây cối rất đẹp nhưng tốc độ còn nhanh, nhân vật/quái cần chuyển sang **Spine/Live2D tách ảnh vẽ tay thành từng mảnh bộ phận**, và góc nhìn cần kéo xa ra để thấy bao quát khung cảnh rừng cổ thụ.

## User Stories
- Là người chơi, tôi muốn thấy nhân vật giữ nguyên nét vẽ tay đã duyệt nhưng cử động mềm mượt liên tục: tay chân đánh nhịp rõ, tai rung trễ pha, đuôi/khăn quàng/vạt áo choàng uốn sóng Live2D theo gió & vận tốc, mắt biết chớp, vệt kiếm 3D nối liền lưỡi kiếm.
- Là người chơi, tôi muốn nhịp độ chạy/nhảy/chém/đánh Sói êm ái, dễ đọc và góc camera rộng thấy trọn vẻ hùng vĩ của khu rừng.
- Là người chơi, tôi muốn tự do nhảy lên các tầng tán cây cao, phá tường gai ẩn tìm bí mật, đọc 3 Bia Ký Ức để ghép câu chuyện vùng đất, thu thập đủ 3 Ấn Linh Hồn để mở Cổng và chạm vào Trái Tim Ký Ức.

## Functional Requirements
- **FR-1:** Thế giới liên thông `x ∈ [-46, 48]`, **14 bệ rễ cây/đá rêu**, chia 4 vùng tự nhiên (*Bờ Suối Ánh Trăng*, *Hẻm Gai Tối*, *Cổng Cổ Ngữ*, *Thánh Địa Ký Ức*), backdrop mở rộng `170×82`, cổ thụ `18.5–25.5m` và lớp dương xỉ tiền cảnh parallax.
- **FR-2:** **Tường Gai phá được** (`x = 4.5`) chặn lối vào hốc bí mật chứa Bia Ký Ức #2 và Ấn #2 (phá bằng 2 nhát chém thường hoặc 1 nhát dạng Hiệp Sĩ Lá).
- **FR-3:** **3 Ấn Linh Hồn** (`seal_1` tầng cao Tây, `seal_2` sau tường gai, `seal_3` do Sói Đầu Đàn canh phía Đông) + **3 Bia Ký Ức** phủ rêu hé lộ cốt truyện vùng đất.
- **FR-4:** **3 Sói Gai Bóng Đêm** (2 thường + 1 Đầu Đàn to hơn) vận hành bằng **rig 7 mảnh vẽ tay** (`w_tail`, `w_torso`, `w_head`, `w_leg_fl/fr/bl/br`), sải 4 chân tứ túc, telegraph gầm cúi dễ đọc (`0.68s`), stagger, tan biến khi bị hạ.
- **FR-5:** **Bệ Cổ Ngữ (`x = 28.4`) & Cổng Phong Ấn phủ rêu (`x = 32.0`)**: chặn hoàn toàn cho tới khi đủ `3/3` Ấn; khi kích hoạt sẽ bắn 3 tia sáng giải phong ấn (`1.4s`), mở đường tới **Trái Tim Ký Ức (`x = 41.8`)** → `mysteryRevealed = true`.
- **FR-6 (CHG V4.5):** Pipeline tách mảnh `scripts/slice-spine-parts.py` tạo **39 mảnh PNG mềm biên** (`public/assets/v4/spine/*.png` + `manifest.json` + `src/v4/engine/spineManifest.ts`). `OriSpineRig` & `WolfSpineRig` gắn vào cây xương `THREE.Group` + `DeformableSpriteMesh` (uốn sóng Live2D cho đuôi, khăn quàng Hồ Ly, vạt áo choàng Hiệp Sĩ Lá, co duỗi chi) + `DynamicBladeRibbon` (ShaderMaterial 3D bám mũi & chuôi kiếm thật).

## Business Rules
- `src/v4/domain/**` thuần TypeScript 100% (không DOM / Three.js).
- Không vượt qua Cổng Phong Ấn khi chưa đủ `3/3` Ấn.
- Tường Gai chặn đường cho đến khi `hp <= 0`.

## Permissions
Không áp dụng.

## Integrations
`Three.js`, `EffectComposer` + `UnrealBloomPass`, 39 mảnh texture `public/assets/v4/spine/*.png`, môi trường tranh vẽ `public/assets/v3/{bg_forest_wide.jpg,tree_ancient.png,prop_*.png}`.

## Non Functional Requirements
- Nhịp độ *Ori* êm hơn ~35%: `moveSpeed` (`6.4 / 7.8 / 5.6`), `gravity = 22.0`, `jumpVel` (`12.2 / 12.8 / 11.6`), `dashTimer = 0.24s`, Sói tuần tra `1.4`, truy đuổi `2.7 / 3.2`, windup `0.68s`.
- Camera siêu rộng mặc định `Z = 31.5` (`fov = 40°`), nút/phím `[V]` chuyển `Siêu Rộng [V]` ↔ `Cận Cảnh [V]` (`Z = 17.0`).
- Mobile ngang `844×390` nút chạm `>= 48×48px`, `0` tràn ngang.

## Acceptance Criteria
- **AC-1:** Khám phá đủ `x ∈ [-46, 48]`, coyote time `0.1s`, jump buffer `0.1s`, nhảy kép & đáp đủ 14 bệ rễ cây với trọng lực `22.0`.
- **AC-2:** Tường Gai chặn trước khi vỡ và mở lối sau khi vỡ (`2` hit thường hoặc `1` hit Knight).
- **AC-3:** Cổng Phong Ấn chặn khi `< 3` Ấn, tự khai mở khi tiếp cận Bệ Cổ Ngữ với `3/3` Ấn, chạm Trái Tim Ký Ức bật `mysteryRevealed = true`.
- **AC-4:** Combo 3 đòn, chuyển 3 dạng A/B/C, Wisp bắn tự động (A), Sói 4 chân bị stagger & hạ gục đúng luật.
- **AC-5 (CHG V4.5):** 39 mảnh ảnh vẽ tay tách sạch không lộ khe/cạnh vuông (`v45_spine_parts_proof.jpg`), `OriSpineRig`/`WolfSpineRig` hiển thị mượt, camera siêu rộng `Z = 31.5` thấy bao la rừng cổ thụ (`v4_wide_exploration.png`), `v4_motion_proof_strip.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png` sạch đẹp, `0` lỗi console.

## Out Of Scope
Màn 2+, Boss 2 pha, Save system (chờ Chủ dự án duyệt bản Slice V4.5 này trước).
