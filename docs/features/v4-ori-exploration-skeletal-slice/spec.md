> Status: Draft (Vertical Slice V4.6 — Chờ Chủ dự án duyệt)

# Spec — V4.9 Thung Lũng Cổ Thụ (Nền Đất Đặc Khít Chân, Bóng Tiếp Xúc Thẳng Đứng & Camera Siêu Xa `Z = 56.0`)

## Goal
Xây dựng **1 thung lũng rừng cổ liên thông ~95m** nơi người chơi điều khiển 3 dạng Ori (hệ thống **Spine/Live2D 2-khớp GPU Three.js lắp từ 54 mảnh vẽ tay**, đứng **2 chân** ↔ chạy **4 chân**, tấn công bằng **Quất Đuôi 3 đốt**, **nhảy tự nhiên không xoay vòng**) với **nhịp độ êm ái**, **camera toàn cảnh `Z = 40.5`**, **14 bệ gỗ phẳng rêu sáng bám khít chân (`0.00m` hở)**, đánh Sói 7 mảnh, phá tường gai bí mật, gom đủ **3 Ấn Linh Hồn**, mở khóa **Cổng Cổ Ngữ** và khám phá **Thánh Địa Ký Ức**.

## Business Context
Theo phản hồi trực tiếp của Chủ dự án sau V4.5:
1. Chậm thêm một chút và kéo camera xa hơn nữa để thấy bản đồ rộng hơn.
2. Cắt sprite chi tiết hơn để chuyển động mượt giữa đứng 2 chân ↔ chạy 4 chân, và đổi từ dùng kiếm sang đánh đuôi.
3. Làm lại hoạt ảnh nhảy (bỏ xoay vòng sprite thiếu tự nhiên).
4. Làm rõ các bệ cây gỗ trên không và sửa bounding box để bàn chân đứng khít mặt gỗ không còn cảm giác lơ lửng.

## User Stories
- Là người chơi, tôi muốn thấy tinh linh đứng thẳng 2 chân khi nghỉ, hạ người chạy 4 chân mượt mà khi di chuyển, quất đuôi 3 đốt tạo dải ánh sáng cong mềm khi tấn công, và bật nhảy/nhảy kép tự nhiên không lộn vòng.
- Là người chơi, tôi muốn nhận diện rõ mọi bệ gỗ trên không từ góc nhìn toàn cảnh rộng, và khi đứng trên bệ gỗ thì bàn chân chạm chặt mặt gỗ không bị hở lơ lửng.

## Functional Requirements
- **FR-1:** Thế giới liên thông `x ∈ [-46, 48]`, **14 bệ gỗ/đá rêu phẳng mặt trên (`plat_{root,canopy,moss_stone}.png`, mặt đi `y = 24/160 = 0.15`)**, backdrop `215×106`, cổ thụ `22–32m`, dương xỉ tiền cảnh parallax.
- **FR-2:** **Tường Gai phá được** (`x = 4.5`) chặn lối vào hốc bí mật chứa Bia Ký Ức #2 và Ấn #2 (phá bằng 2 nhát quất đuôi thường hoặc 1 nhát dạng Hiệp Sĩ Lá).
- **FR-3:** **3 Ấn Linh Hồn** + **3 Bia Ký Ức** phủ rêu hé lộ cốt truyện vùng đất.
- **FR-4:** **3 Sói Gai Bóng Đêm** (rig 7 mảnh vẽ tay), tuần tra `1.05`, chase `2.1/2.5`, windup `0.78s`.
- **FR-5:** **Bệ Cổ Ngữ (`x = 28.4`) & Cổng Phong Ấn phủ rêu (`x = 32.0`)** → **Trái Tim Ký Ức (`x = 41.8`)**.
- **FR-6 (CHG V4.6):**
  - Pipeline `scripts/slice-spine-parts.py` tạo **54 mảnh Spine/Live2D** (gồm **chi 2 khớp `uarm/farm`, `thigh/shin`**, **đuôi 3 đốt `tail_1..3`** cho cả 3 dạng A/B/C, bỏ toàn bộ kiếm/đoản kiếm, giữ 7 mảnh Sói) + **3 sprite bệ gỗ phẳng mặt trên**.
  - `OriSpineRig`: `quadBlend` chuyển mượt đứng 2 chân ↔ chạy 4 chân; combo quất đuôi 3 đốt + `DynamicBladeRibbon` bo mềm cả đầu lẫn đuôi (không nhân tỷ lệ chồng lên đốt con); hoạt ảnh nhảy 5 pha tự nhiên + vòng sóng khí 3D khi nhảy kép (`doubleJumpSpin = 0`).
  - `heroShadow` bám trực tiếp lên mặt bệ gỗ cao nhất bên dưới nhân vật (`supportY`).

## Business Rules
- `src/v4/domain/**` thuần TypeScript 100% (không DOM / Three.js).
- Bounding box ngang bệ đứng siết chặt `halfW = p.width * 0.46` để không đứng lơ lửng ngoài mép gỗ.
- Không vượt qua Cổng Phong Ấn khi chưa đủ `3/3` Ấn.

## Permissions
Không áp dụng.

## Integrations
`Three.js`, `EffectComposer` + `UnrealBloomPass`, 54 mảnh `public/assets/v4/spine/*.png`, 3 sprite bệ gỗ `public/assets/v4/platforms/*.png`, môi trường tranh vẽ `public/assets/v3/*`.

## Non Functional Requirements
- Nhịp độ chắc tay (khử lơ lửng): `moveSpeed` (`4.8 / 5.8 / 4.3`), trọng lực bất đối xứng (**`38.0` bật / `54.0` rơi**), `jumpVel` (`16.0 / 16.6 / 15.4`), `doubleJumpVel` (`14.5 / 15.0 / 13.8`), `dashTimer = 0.26s`, Sói windup `0.78s`, gravity Sói `30.0`, kèm hạt bụi rêu khi sải bước & tiếp đất (`#a7f3d0`).
- Nền đất đặc (`createSolidForestFloorTexture`, `1024×1024`, viền rêu đặc tại `y = +0.02`, không hở vùng đất trong suốt), `heroShadow` & bóng Sói dạng billboard thẳng đứng quay về camera (`renderOrder = 6`, không `rotateX`) để hiện rõ trên mọi góc nhìn ngang & trên 14 bệ gỗ; `quadYOffset` hạ sát đất (`moonlit -0.44`, `fox -0.35`, `knight -0.49`).
- Camera 3 nấc `[V]`: **`Siêu Xa [V]` (`Z = 56.0`, mặc định, `fov = 44°`, `far = 260`)** ↔ **`Vừa [V]` (`Z = 34.0`)** ↔ **`Cận Cảnh [V]` (`Z = 18.5`)**; mở rộng backdrop `275×140`, cổ thụ `26–42m`, nền đất `240m` (0 viền đen).
- Mobile ngang `844×390` nút chạm `>= 48×48px`, `0` tràn ngang.

## Acceptance Criteria
- **AC-1:** Khám phá đủ `x ∈ [-46, 48]`, coyote time `0.1s`, nhảy kép tự nhiên (`doubleJumpSpin === 0`), đáp đủ 14 bệ gỗ với bounding box khít `width * 0.46` và `gravity = 16.5`.
- **AC-2:** Tường Gai chặn trước khi vỡ và mở lối sau khi vỡ (`2` hit thường hoặc `1` hit Knight).
- **AC-3:** Cổng Phong Ấn chặn khi `< 3` Ấn, tự khai mở với `3/3` Ấn, chạm Trái Tim Ký Ức bật `mysteryRevealed = true`.
- **AC-4:** Combo quất đuôi 3 đòn, chuyển 3 dạng A/B/C, Wisp bắn tự động (A), Sói 4 chân stagger & KO đúng luật.
- **AC-5 (CHG V4.6):** Ảnh `v46_spine_parts_proof.jpg`, `v46_platforms_proof.png`, `v4_wide_exploration.png`, `v4_motion_proof_strip.png`, `v4_m2_run_b.png`, `v4_m5_swing_smear.png`, `v4_m6_follow.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png` chứng minh đủ 4 góp ý, `0` lỗi console.

## Out Of Scope
Màn 2+, Boss 2 pha, Save system (chờ Chủ dự án duyệt bản Slice V4.6 này trước).
