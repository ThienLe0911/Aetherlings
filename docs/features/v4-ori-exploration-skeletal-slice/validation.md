# Validation — V4/V4.5 Thung Lũng Cổ Thụ

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V4-01 | AC-1 | Chạy `[-46, 48]`, test coyote time + jump buffer + nhảy kép + đáp bệ với trọng lực `22.0` | Đúng biên, nhảy mượt không hụt phím, đáp bệ 1 chiều chính xác | Unit | PASS (V4.5, 191/191) |
| TC-V4-02 | AC-2 | Lao vào Tường Gai trước và sau khi chém vỡ | Trước khi vỡ bị chặn ở `x < 4.5`; vỡ sau 2 hit thường hoặc 1 hit Knight thì đi qua được | Unit | PASS (V4.5, 191/191) |
| TC-V4-03 | AC-3 | Lao vào Cổng với `0/3`, rồi gom đủ `3/3` Ấn, kích hoạt Bệ, chạy tới Trái Tim Ký Ức | Cổng chặn khi `< 3`, mở sau `1.4s` khi đủ `3/3`, chạm Trái Tim bật `mysteryRevealed = true` | Unit | PASS (V4.5, 191/191) |
| TC-V4-04 | AC-4 | Combo 3 đòn, đổi dạng A/B/C, kiểm tra Wisp và hạ Sói 4 chân | Combo tăng sát thương, Wisp chỉ bắn ở dạng A, Sói stagger & bị KO đúng luật | Unit | PASS (V4.5, 191/191) |
| TC-V4-05 | AC-5 | Kiểm tra `v45_spine_parts_proof.jpg`, `v4_wide_exploration.png`, `v4_motion_proof_strip.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v4_wolf_combat.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png` | 39 mảnh vẽ tay ghép mượt không hở khớp/cạnh vuông, camera siêu rộng `Z=31.5`, Cổng Cổ Ngữ phủ rêu, E2E `2/2` (`22.0s`), `0` lỗi console | E2E / Visual | PASS (V4.5 — chờ Chủ dự án duyệt) |

## Lịch sử CHG V7.0 (2026-12-29)
- **Thay tạo hình procedural bằng 3 mẫu 3D nghệ sĩ điêu khắc từ Sketchfab (CC-BY 4.0, `docs/ASSETS_CREDITS.md`):**
  - `hero_kai_moonlit.glb` (`2.6MB`, 41 xương Mixamo, 8 clip thật), `hero_phoenix_moonlit.glb` (`1.2MB`, 89 xương, **khử màu cầu vồng sang bạc ánh trăng & lam sương chuẩn *Ori***, giữ nguyên alpha lông cánh), `hero_kai_verdant.glb` (`2.6MB`, giáp rêu ngọc), `wolf_hell_briar.glb` (`2.3MB`, 34 xương Bip01 nguyên bản giữ 100% rig + emission tím chạng vạng).
  - Bổ sung `emissiveMap` nhẹ + nâng nhẹ scale (`1.24/1.28`) và Fresnel rim (`0.52–0.62`) giúp nhân vật & sói nổi bật rõ ràng ở cả góc siêu rộng `Z=34/48` lẫn cận cảnh `Z=18.5`.
- **Thay hoàn toàn tiếng ù 3 sóng sine cũ bằng nhạc rừng chill (`src/v4/engine/forestAudio.ts`):** Stereo convolution reverb `2.8s`, gió rừng pink-noise LFO, felt piano + đàn hạc Celtic (D Dorian / Fmaj9 ~66 BPM), SFX êm tai & nút **`Nhạc [M]` / `Im [M]`** (khớp gọn 1 hàng trên mobile `844×390`, 0 tràn lề).
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `36/36` (**`193/193 PASS`**), `npm run build` (`1.47s`), Playwright E2E `2/2 PASS` (`32.3s`, `modelsReady === true`, 0 lỗi console/WebGL); đã soi trực quan contact sheet Blender `v7_blender_characters_sheet.png` và đủ ảnh live Three.js (`v4_wide_exploration.png`, `v4_m1_run_a.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v5_sunken_hollow.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png`, `v4_motion_proof_strip.png`).
- **Tinh chỉnh V7.0.1 (Chủ dự án chốt Nguyệt Linh & Hộ Vệ Rừng, yêu cầu thu nhỏ nhân vật):** Giảm ~20% scale (`moonlit` & `knight`: `1.24 → 0.98`, `fox`: `1.28 → 1.04`) và hạ nhẹ độ cao bay của Wisp (`y: 2.15 → 1.78`, `x: -0.68 → -0.56`). Đã kiểm chứng `typecheck`, `36/36` (`193/193 PASS`), `build` (`1.13s`), Playwright E2E (`2/2 PASS`, `32.6s`, 0 lỗi console) và soi trực quan 4 ảnh mới.

## Lịch sử CHG V6.5 (2026-12-29)
- **Analytical 2-Bone Foot-Target IK (`step=1`, 30fps) & Exact Part-Locked Weighting trước `SUBSURF`:**
  - Chạy lại Blender 5.3 qua `blender_blender` MCP cho cả 4 mô hình: `fox_moonlit.glb` (`763.3KB`), `fox_frost.glb` (`823.4KB`), `fox_verdant.glb` (`838.8KB`), `wolf_briar.glb` (`607.4KB`).
  - Khắc phục triệt để gai bụng/nách trên cả 8 khung Blender contact sheet (`v65_blender_fox_motion.png`, `v65_blender_wolf_motion.png`); sửa hướng uốn cột sống và chu kỳ chân `coil = sin(p)` đối pha thật giữa thu chân cuộn (`Run Coil`) và duỗi bay (`Run Stretch`); thay sọc chéo waffle bằng noise lông ngang mượt `512×512` packed + rune Ori phát sáng; làm mềm mi mắt Hồ Ly và thêm con ngươi dọc sắc sảo cho Sói.
- **Smooth Damped 3D Yaw Turnaround (`src/v4/engine/glbCharacterRigs.ts`):**
  - Chuyển cả `FoxGlbRig` & `WolfGlbRig` từ lật `scale.x = ±1` sang `root.rotation.y` damped (`0 ↔ Math.PI`, giữ `scale.x = +1`) kèm inner `modelPivot` tách riêng pitch `groundSlope` / airborne `vy` / run lean. Tinh chỉnh Fresnel rim (`0.34/0.50`) và `speedMult` giảm trượt chân.
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `36/36` (`192/192 PASS`), `npm run build` (`786ms`), Playwright E2E `2/2 PASS` (`32.9s`, `modelsReady === true`, 0 lỗi console); đã soi trực quan 2 Blender contact sheets + đủ 8 ảnh Three.js (`v4_wide_exploration.png`, `v5_sunken_hollow.png`, `v4_motion_proof_strip.png`, `v4_m1_run_a.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png`).

## Lịch sử CHG V6.0 (2026-12-29)
- **Thay rối giấy 2D bằng mô hình 3D xương thật từ Blender 5.3 (`blender_blender` MCP):**
  - `fox_moonlit.glb` (`511.5KB`, 26 xương), `fox_frost.glb` (`564.7KB`, 29 xương, khăn bay), `fox_verdant.glb` (`569.1KB`, 26 xương, áo choàng lá ngọc), **10 animation clips 30fps/mẫu** (`Idle`, `Prowl`, `Run`, `Crouch`, `Jump`, `Fall`, `Land`, `WallSlide`, `Dash`, `Attack`).
  - `wolf_briar.glb` (`423.2KB`, 24 xương, **6 animation clips**: `Idle`, `Patrol`, `Chase`, `Windup`, `Lunge`, `Stagger`), clone nhiều cá thể qua `SkeletonUtils.clone`.
  - Đã xử lý triệt để lỗi kéo rách bụng bằng strict region-lock (`abs(p.y) > 0.032` / `0.045`), thêm vertex color gradient hội họa (`Col` → `COLOR_0`) và cân chỉnh ánh sáng `DirectionalLight (0.95)` + Ori Fresnel rim (`0.36/0.56`) giữ rõ chi tiết mắt, móng & lớp lá ngọc.
- **Tích hợp `src/v4/engine/glbCharacterRigs.ts`:** `THREE.AnimationMixer` với **`crossFadeTo`** mượt (`0.06–0.16s`), `timeScale` khớp `|vx|`, dải `DynamicBladeRibbon` bám trực tiếp xương `Tail_05`, giữ nguyên 100% rừng sâu 4 tầng V5.0.
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `36/36` (`192/192 PASS`), `npm run build` (`870ms`), Playwright E2E `2/2 PASS` (`29.7s`, `modelsReady === true`, 0 lỗi console/WebGL); đã soi trực quan 4 render Blender + toàn bộ screenshot Three.js (`v4_wide_exploration.png`, `v5_sunken_hollow.png`, `v4_motion_proof_strip.png`, `v4_m1_run_a.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png`).

## Lịch sử CHG V5.0 (2026-12-29)
- **Rừng sâu chiaroscuro sáng/tối đan xen (`src/v4/engine/forestShaders.ts`):** Shader `createForestLitMaterial` thay sprite phẳng sáng đồng loạt bằng ambient rừng rậm (`0.25–0.38`) + 6 vùng ánh sáng xuyên tán (`uLightPools[6]`) + bóng lá trôi động + ánh sáng linh hồn động quanh Hồ Ly; dịu `UnrealBloomPass` (`0.14 / 0.93`) để nét vẽ lông sắc nét.
- **Map đa tầng dọc + ngang (4 tầng):** Địa hình nhấp nhô `getV4TerrainY` + 2 hầm rễ ngầm Tầng 0 (`y = -4.2m`) có khung vách rễ & cầu `dropGrate`, 26 bệ gỗ 4 tầng, 5 thân cây bám tường (`Wall-Slide/Wall-Jump`), 6 Nấm Bật nảy đàn hồi, 2 cột Gió Nâng, ~220 bụi hoa & cỏ tương tác lay đưa (`createInteractiveGrassMaterial`, bụi rậm xếp sau chân hồ ly `renderOrder = 4`, cỏ thấp trước chân `renderOrder = 24` rẽ mượt khi cáo đi qua).
- **Hồ Ly 4 chân Live2D thật (`76` mảnh vẽ mới):** Xương sống 3 đốt (`rump/waist/chest`), chân 3 khớp (`uarm/farm/paw`, `thigh/shin/hpaw`), đuôi 4 đốt (`tail_1..4`), mắt `eye_blink`/`eye_fierce`, đi mèo 4 nhịp (`BL→FL→BR→FR`, `prowl`) hòa mượt vào phi nước đại (`run`), `crouch`, `wall_slide`.
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `36/36` (`192/192 PASS`), `npm run build` (`827ms`), Playwright E2E `2/2 PASS` (`20.1s`, 0 lỗi console); đã soi trực quan `v4_wide_exploration.png`, `v5_high_canopy.png`, `v5_sunken_hollow.png`, `v4_motion_proof_strip.png`, `v4_m1_run_a.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png`.

## Lịch sử CHG V4.9 (2026-12-29)
- **Triệt tiêu nền đất giả bị hụt `-1.81m`:** Thay `createMossGroundTexture()` (trong suốt `0..22%`) bằng `createSolidForestFloorTexture()` (`1024×1024`, khớp tỷ lệ 1:1 ô `13.3×14m` không kéo giãn dọc) có **viền rêu lượn sóng đặc khít tại `y = +0.02`** và đất rễ cây đặc 100% xuống đáy; bổ sung hạt bụi rêu (`#a7f3d0`) khi chạy/tiếp đất.
- **Bóng tiếp xúc thẳng đứng rõ nét (`renderOrder = 6`):** Bỏ `rotateX(-Math.PI/2)` trên `heroShadow` (`2.35×0.48`) và bóng Sói (`3.0×0.42 × scale`), dùng `createContactShadowTexture()` (`rgba(2,8,14,0.92)`) đặt tại `supportY - 0.04, z = 0.14` để bám chân rõ ràng trên cả mặt đất và 14 bệ gỗ.
- **Hạ trọng tâm 4 chân & siết trọng lực:** `quadYOffset` hạ sâu (`moonlit -0.44`, `fox -0.35`, `knight -0.49`), `gallopBob` giảm xuống `Math.sin(cyc * 2) * 0.025 * stride - 0.02`, trọng lực tăng **`38.0` bật / `54.0` rơi** (`jumpVel 16.0/16.6/15.4`, `doubleJumpVel 14.5/15.0/13.8`).
- **Camera Siêu Xa thật sự (`Z = 56.0`, `fov = 44°`, `far = 260`):** Nâng cấp nút/phím `[V]` thành 3 nấc (`Siêu Xa [V]` `Z=56.0` → `Vừa [V]` `Z=34.0` → `Cận Cảnh [V]` `Z=18.5`); mở rộng `bgMesh` `275×140`, cổ thụ `26–42m`, nền đất `240m`, mặt đáy `242×14m` tại `y = -16.8` đảm bảo **0 viền đen** trên desktop & mobile.
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `36/36` (`191/191 PASS`), `npm run build` (`813ms`), Playwright E2E `2/2 PASS` (`15.2s`, 0 lỗi console); ảnh `v4_wide_exploration.png`, `v4_m1_run_a.png`, `v4_m6_follow.png`, `v4_form_b_fox.png`, `v4_gate_awakening.png`, `v4_mobile_landscape.png` & `v4_motion_proof_strip.png` đạt yêu cầu trực quan.

## Lịch sử CHG V4.8 (2026-12-29)
- **Bù góc gốc từng chi (`calcLimbRestAngle`) + `bodyTilt`:** Sửa triệt để lệch góc gốc trái/phải của ảnh gốc `hero_{a,b,c}_idle.png` để `0 rad` luôn thẳng đứng xuống `-Y` trên cả 3 dạng A/B/C.
- **Chu kỳ chạy phi nước đại 4 pha thật (`evalQuadrupedLimb`):** Pha chống đẩy đất (`0..0.52`) duỗi chân đẩy từ trước về sau không trượt băng; pha nhấc thu chân (`0.52..1`) gập khuỷu/gối về sau (góc âm sinh học) rõ ràng. Pha `rotary gallop`: `frontL = cyc`, `frontR = cyc - 0.55`, `hindL = cyc + π`, `hindR = cyc + π - 0.55`, kèm uốn lưng (`tTilt`, `tSquash`), đầu giữ ổn định, đuôi 3 đốt lướt sóng nối tiếp.
- Tăng nhẹ `runCycle` (`1.42 → 1.65`) và damping chi khi chạy (`14 → 24`) để bước phi rõ nhịp & không bẹt biên độ.
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `36/36` (`191/191 PASS`), `npm run build` (`734ms`), Playwright E2E `2/2 PASS` (`13.8s`, 0 lỗi console); ảnh `v4_motion_proof_strip.png` & `v4_m2..m5` xác nhận đủ 4 pha chạy tự nhiên không gập ngược khớp.

## Lịch sử CHG V4.7 (2026-12-29)
- **Khử cảm giác lơ lửng:** Tăng trọng lực bất đối xứng chuẩn platformer (**`32.0` khi bật / `44.0` khi rơi**), tăng `jumpVel` (`14.8/15.4/14.2`) & `doubleJumpVel` (`13.4/14.0/12.8`) giữ nguyên tầm nhảy tới đủ 14 bệ gỗ nhưng rơi nhanh dứt khoát; tăng trọng lực Sói `30.0`.
- **Mặc định 100% dáng 4 chân (cả 3 dạng A/B/C):** Bỏ hoàn toàn dáng đứng 2 chân; đứng nghỉ, chạy sát đất, tiếp đất, lướt và quất đuôi 3 đốt đều xuất phát từ **thế 4 chân chạm đất khít**.
- Chỉnh chính xác `quadYOffset` theo từng dạng (`moonlit -0.34`, `fox -0.25`, `knight -0.42`) và mở rộng bóng tiếp xúc `heroShadow` (`2.55 × 0.72`, `opacity 0.92`) bám sát mặt đất/mặt gỗ (`supportY`).
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `36/36` (`191/191 PASS`), `npm run build` (`1.05s`), Playwright E2E `2/2 PASS` (`14.2s`, 0 lỗi console); ảnh `v4_m1_run_a.png`, `v4_m6_follow.png`, `v4_form_b_fox.png`, `v4_form_c_knight.png` xác nhận cả 4 bàn chân chạm khít mặt bệ gỗ & mặt đất.

## Lịch sử CHG V4.6 (2026-12-28)
- Nâng cấp **54 mảnh Spine/Live2D 2-khớp** (`uarm/farm`, `thigh/shin`) + **đuôi 3 đốt (`tail_1..3`)** cho cả 3 dạng A/B/C; bỏ toàn bộ kiếm/đoản kiếm.
- **Đứng 2 chân ↔ Chạy 4 chân mượt (`quadBlend`)** với gập khuỷu & gối thật; **Quất Đuôi 3 đốt** + `DynamicBladeRibbon` bo mềm (đã bỏ scale chồng lên `tail2/tail3`).
- **Bỏ hoàn toàn xoay vòng khi nhảy kép** (`doubleJumpSpin = 0`), thay bằng hoạt ảnh đạp không khí tự nhiên + vòng sóng ánh sáng 3D dưới chân.
- **Giảm tốc thêm & mở rộng camera**: `gravity = 16.5`, `moveSpeed = 4.8/5.8/4.3`, Sói windup `0.78s`, camera toàn cảnh **`Z = 40.5`** (`fov = 42°`, `Toàn Cảnh [V]`).
- **3 sprite bệ gỗ phẳng rêu sáng (`plat_{root,canopy,moss_stone}.png`)** khớp pixel `y = 24/160` (`0.00m` hở chân), siết bounding box ngang `width * 0.46`, bóng tiếp xúc bám đúng mặt bệ (`supportY`).
- Thêm `setPaused()` trên debug hook để Playwright E2E chụp đúng đỉnh động tác (`2/2 PASS`, `14.4s`, `0` lỗi console); unit tests `36/36`, `191/191 PASS`.

## Lịch sử CHG V4.5 (2026-12-28)
- Thay `OriSkeletonPainter`/`WolfSkeletonPainter` (vector Canvas2D) bằng **GPU Three.js Spine/Live2D Multi-Part Painted Sprite Rigs** (`OriSpineRig` + `WolfSpineRig`, 39 mảnh cắt từ artwork đã duyệt).
- Giảm tốc độ & trọng lực *Ori* ~35% (`gravity: 36 -> 22`, `moveSpeed: 6.4/7.8/5.6`, windup Sói `0.52 -> 0.68s`).
- Mở rộng camera mặc định từ `Z = 22.0` ra **`Z = 31.5`** (`fov = 40°`, `Siêu Rộng [V]`) & mở rộng rừng cổ thụ (`18.5–25.5m`) + lớp dương xỉ tiền cảnh.
- Nâng cấp texture Cổng Cổ Ngữ & Bia Đá phủ rêu + tối ưu `step()` debug render khung cuối (`22.0s` toàn bộ E2E V4.5).
- Lưu ý: 4 test E2E cũ của V2/V3 không chạy ở `main.ts` hiện tại vì ứng dụng đang trỏ vào V4.5; toàn bộ 36 file unit test (`191/191`) vẫn xanh 100%.
