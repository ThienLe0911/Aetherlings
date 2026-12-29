> Status: Draft (Vertical Slice V4.6 — Chờ Chủ dự án duyệt)

# Spec — V5.0 Rừng Sâu Đa Tầng (Chiaroscuro Sáng/Tối, Bụi Cỏ Tương Tác) & Hồ Ly 4 Chân Live2D (76 Mảnh)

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
- **NFR V5.0:**
  - **Ánh sáng rừng sâu chiaroscuro (`forestShaders.ts`):** Shader GLSL `createForestLitMaterial` tạo độ tối rừng rậm (`ambient 0.25–0.38`), **6 vùng sáng ánh trăng/nắng xuyên tán (`uLightPools[6]`)**, bóng lá trôi động và **đèn linh hồn động quanh Hồ Ly** chiếu sáng vách cây, bụi rậm & hầm ngầm Tầng 0.
  - **Thế giới đa tầng dọc + ngang (4 tầng):** Tầng 0 (`y = -4.2m`, 2 hầm rễ ngầm dưới cầu `dropGrate`), Tầng 1 (`y = 0..3.6m`, địa hình nhấp nhô `getV4TerrainY` + `~220` bụi/cỏ tương tác lay đưa rẽ sang hai bên khi cáo đi qua), Tầng 2 (`y = 5.2..10.6m`, 5 thân cây bám tường `Wall-Slide/Wall-Jump`, 6 Nấm Bật nảy lò xo, 2 cột Gió Nâng), Tầng 3 (`y = 11.6..13.8m`, Vòm Rừng Ánh Trăng).
  - **Hồ Ly 4 chân Live2D thật (`76` mảnh, 22–23 mảnh/dạng):** Xương sống 3 đốt (`rump → waist → chest`), chân 3 khớp (`uarm/farm/paw`, `thigh/shin/hpaw`), đuôi 4 đốt (`tail_1..4`), lớp mắt `eye_blink` / `eye_fierce`, **đi mèo 4 nhịp (`BL → FL → BR → FR`, `prowl`)** hòa mượt vào **phi nước đại đàn hồi (`run`)**, `crouch`, `wall_slide`.
  - Camera 3 nấc `[V]`: **`Vừa [V]` (`Z = 34.0`, mặc định)** → **`Toàn Cảnh [V]` (`Z = 48.0`)** → **`Cận Cảnh [V]` (`Z = 20.0`)** bám mượt cả X và Y xuyên 4 tầng.
  - Mobile ngang `844×390` nút chạm (gồm nút `▼` cúi/rơi hầm) `>= 48×48px`, `0` tràn ngang.

## Acceptance Criteria
- **AC-1:** Khám phá đủ `x ∈ [-46, 48]`, coyote time `0.1s`, nhảy kép tự nhiên (`doubleJumpSpin === 0`), đáp đủ 14 bệ gỗ với bounding box khít `width * 0.46` và `gravity = 16.5`.
- **AC-2:** Tường Gai chặn trước khi vỡ và mở lối sau khi vỡ (`2` hit thường hoặc `1` hit Knight).
- **AC-3:** Cổng Phong Ấn chặn khi `< 3` Ấn, tự khai mở với `3/3` Ấn, chạm Trái Tim Ký Ức bật `mysteryRevealed = true`.
- **AC-4:** Combo quất đuôi 3 đòn, chuyển 3 dạng A/B/C, Wisp bắn tự động (A), Sói 4 chân stagger & KO đúng luật.
- **AC-5 (CHG V4.6):** Ảnh `v46_spine_parts_proof.jpg`, `v46_platforms_proof.png`, `v4_wide_exploration.png`, `v4_motion_proof_strip.png`, `v4_m2_run_b.png`, `v4_m5_swing_smear.png`, `v4_m6_follow.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png` chứng minh đủ 4 góp ý, `0` lỗi console.

## Out Of Scope
Màn 2+, Boss 2 pha, Save system (chờ Chủ dự án duyệt bản Slice V4.6 này trước).
