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
- Không dùng cutout PNG tĩnh nguyên người cho nhân vật hay quái nữa; mọi chuyển động đều là khớp xương liên tục.
- Bổ sung loop khám phá thực thụ: 14 bệ rễ cây, 1 tường gai phá được, 3 Bia Ký Ức, 3 Ấn Linh Hồn, Bệ Cổ Ngữ mở Cổng Phong Ấn và Trái Tim Ký Ức ở Thánh Địa phía Đông.

## Update V4.5 (2026-12-28) — Nâng cấp lên GPU Three.js Spine/Live2D Painted Multi-Part Bone Tree
Theo phản hồi của Chủ dự án sau V4.0 ("tốc độ nhanh quá", "cần xử lý Spine/Live2D tách sprite thành từng mảnh nhỏ", "góc chơi hơi to"), hệ thống hiển thị nhân vật & Sói đã được nâng cấp từ Canvas2D procedural vector (`OriSkeletonPainter`/`WolfSkeletonPainter`) sang **GPU-native Three.js Spine/Live2D Multi-Part Painted Sprite Rig**:
- `scripts/slice-spine-parts.py` tách 4 bức artwork đã duyệt thành **39 mảnh PNG mềm biên** tại `public/assets/v4/spine/*.png` + `src/v4/engine/spineManifest.ts`.
- `src/v4/engine/spineRigUtils.ts`: `DeformableSpriteMesh` (biến dạng đỉnh Live2D cho đuôi, khăn quàng Hồ Ly, áo choàng Hiệp Sĩ Lá, co duỗi chi) + `DynamicBladeRibbon` (ShaderMaterial dải vệt kiếm 3D mềm).
- `src/v4/engine/oriSpineRig.ts` & `src/v4/engine/wolfSpineRig.ts`: cây xương phân cấp `THREE.Group` dùng damping hàm mũ `60–120fps`.
- `src/v4/domain/explorationSim.ts`: giảm ~35% tốc độ & trọng lực (`gravity = 22.0`) cho cảm giác *Ori* êm ái dễ đọc.
- `src/v4/engine/oriWorldRenderer.ts`: kéo camera mặc định từ `Z = 22.0` ra **`Z = 31.5`** (`fov = 40°`) kèm cổ thụ `18.5–25.5m` & lớp dương xỉ tiền cảnh.

## Update V4.6 (2026-12-28) — 2-Khớp Chuyển 2 Chân ↔ 4 Chân, Đuôi 3 Đốt, Nhảy Tự Nhiên, Bệ Gỗ Khớp Pixel & Camera `Z = 40.5`
- Tách **54 mảnh Spine/Live2D 2-khớp** (`uarm/farm`, `thigh/shin`) + **đuôi 3 đốt** cho 3 dạng A/B/C (bỏ kiếm/đoản kiếm).
- Thêm trạng thái chuyển đổi liên tục đứng 2 chân ↔ chạy 4 chân (`quadBlend`), combo quất đuôi 3 đốt với `DynamicBladeRibbon` bo mềm, và hoạt ảnh nhảy/nhảy kép 5 pha tự nhiên (`doubleJumpSpin = 0` + vòng sóng khí 3D).
- Tạo 3 sprite bệ gỗ/đá rêu phẳng mặt trên (`plat_{root,canopy,moss_stone}.png`, `topRatio = 0.15`), siết bounding box `halfW = p.width * 0.46`, bóng tiếp xúc bám đúng mặt bệ, hạ trọng lực `16.5`, và kéo camera toàn cảnh ra **`Z = 40.5`** (`fov = 42°`).

## Update V4.7 (2026-12-29) — Trọng lực đầm tay & Mặc định 4 chân
- Chuyển mặc định 100% trạng thái mặt đất sang dáng **4 chân chạm đất khít** (cả 3 dạng A/B/C), bỏ dáng đứng 2 chân; siết bóng tiếp xúc `2.55 × 0.72` bám sát `supportY`.
- Áp trọng lực bất đối xứng chuẩn platformer (`32.0` bật / `44.0` rơi, `jumpVel: 14.8/15.4/14.2`) để khử hoàn toàn cảm giác lơ lửng khi nhảy/rơi.

## Update V4.8 (2026-12-29) — Chu kỳ phi nước đại 4 pha & Bù góc gốc từng chi
- Bổ sung `calcLimbRestAngle()` tự động quy đổi góc gốc trái/phải của từng mảnh chi trên `hero_{a,b,c}_idle.png` về chuẩn thế giới `0 rad = -Y` (trừ cả `bodyTilt`), khắc phục triệt để lệch dáng trái/phải.
- Thay công thức `sin` cứng bằng `evalQuadrupedLimb()` mô phỏng **rotary gallop thú rừng 4 pha** (chống đẩy đất duỗi chân → nhấc thu chân gập khuỷu/gối về sau), uốn lưng nhịp nhàng & ổn định góc đầu.

## Update V4.9 (2026-12-29) — Nền đất đặc `y=+0.02`, bóng billboard & Camera Siêu Xa `Z = 56.0`
- Thay texture nền trong suốt cũ bằng `createSolidForestFloorTexture()` (`1024×1024`, viền rêu đặc tại `y = +0.02`) + bóng tiếp xúc billboard thẳng đứng (bỏ `rotateX`) để cả 4 chân nhân vật và Sói neo chặt vào mặt đất/bệ gỗ; tăng trọng lực `38.0/54.0` + bụi rêu bước chạy/tiếp đất.
- Kéo camera mặc định ra **`Z = 56.0`, `fov = 44°`** với chu kỳ 3 nấc `[V]` (`Siêu Xa`/`Vừa`/`Cận Cảnh`) và mở rộng toàn bộ cảnh quan (`bgMesh 275×140`, cổ thụ `26–42m`, nền đất `240m`, 0 viền đen).

## Update V5.0 (2026-12-29) — Rừng Sâu Chiaroscuro 4 Tầng & Hồ Ly 4 Chân Live2D 76 Mảnh
- Vẽ mới hoàn toàn 3 bộ sprite Hồ Ly 4 chân ngang (`moonlit`/`frost`/`verdant`) + foliage rừng rậm (`bush`, `grass_tuft`, `bounce_shroom`, `climb_trunk`), chroma-key `#FF00FF` sạch viền và cắt thành **76 mảnh Live2D** (`scripts/slice-feline-live2d.py` → `felineManifest.ts`).
- `OriSpineRig` mô phỏng sinh cơ học mèo/cáo (cột sống 3 đốt, chân 3 khớp, đuôi 4 đốt, chớp mắt & mắt chiến đấu, đi mèo 4 nhịp `BL→FL→BR→FR` hòa mượt vào phi nước đại).
- `forestShaders.ts` thêm chiếu sáng sáng/tối rừng rậm + đèn linh hồn động + ~220 bụi/cỏ tương tác lay đưa; thế giới mở rộng thành **4 tầng dọc + ngang** (2 hầm rễ ngầm Tầng 0, 26 bệ, 5 thân cây leo `Wall-Slide/Wall-Jump`, 6 Nấm Bật nảy, 2 cột Gió Nâng).

## Update V6.0 (2026-12-29) — Chuyển Nhân Vật & Quái Sang 3D Skinned Blender `.glb` + `AnimationMixer` (Chuẩn *Ori*)
- Kết nối trực tiếp **Blender 5.3 qua Blender Lab MCP** để dựng, gắn xương (24–29 bones, smooth analytical capsule skinning) và bake **10 clip (Hồ Ly) / 6 clip (Sói)** ở 30fps ra `public/assets/v6/models/{fox_moonlit,fox_frost,fox_verdant,wolf_briar}.glb`.
- `src/v4/engine/glbCharacterRigs.ts` nạp qua `GLTFLoader` + `SkeletonUtils.clone`, chạy `THREE.AnimationMixer` với **`crossFadeTo`** mượt và shader **Ori Fresnel Rim-Glow** (`onBeforeCompile`) đặt trong đúng không gian rừng sâu chiaroscuro 4 tầng V5.0.

## Update V6.5 (2026-12-29) — Analytical 2-Bone IK (`step=1`), Part-Locked Skinning, `512×512` Fur UV & Smooth 3D Turnaround
- Gán vertex group theo từng bộ phận **TRƯỚC** khi `SUBSURF` (`body`, `head`, `ear_L/R`, `front_L/R`, `hind_L/R`, `tail`, `scarf`, `jaw`) triệt tiêu hoàn toàn gai kéo da bụng/nách trên mọi tư thế phi nước đại & quất đuôi.
- Bake toàn bộ animation bằng **Analytical 2-Bone Foot-Target IK (`step=1`, 30fps)** kết hợp chu kỳ `coil = sin(p)` đồng bộ cột sống & đối pha chân trước/sau; pack texture lông ngang mượt `512×512` (pure `numpy` anisotropic stretched noise) + rune Ori.
- Thay `scale.x = ±1` bằng xoay `root.rotation.y` damped (`0 ↔ Math.PI`, giữ `scale.x > 0`) và tách `modelPivot` xử lý pitch/slope/lean không gây gimbal fight.

## Update V7.0 (2026-12-29) — Artist-Sculpted Sketchfab 3D Assets (CC-BY 4.0) & Procedural Chill Forest Audio
- Thay bộ model procedural cũ bằng **3 mẫu 3D nghệ sĩ** (`KAI`, `Phoenix Bird`, `Hell Wolf`, credit đầy đủ tại `docs/ASSETS_CREDITS.md`), chuẩn hóa/nén/recolor trong Blender 5.3 (riêng `hell_wolf.glb` patch trực tiếp `emissiveTexture` nhị phân để tránh lỗi scale Bip01 `0.01/100.0` của importer Blender).
- Thay `AudioV2` (3 sóng sine cố định) trong V4 bằng `ForestAudioEngine` (`src/v4/engine/forestAudio.ts`: felt piano + đàn hạc Celtic + stereo convolution reverb + gió rừng pink-noise LFO + nút bật/tắt `[M]`).
