> Status: Draft (Vertical Slice V4.6 — Chờ Chủ dự án duyệt)

# Tasks — V4/V4.5/V4.6 Thung Lũng Cổ Thụ

- [x] **T1–T7:** Dựng V4.0 thung lũng ~95m, 2-Bone IK + domain thuần + UI + E2E.
- [x] **T8–T12 (CHG V4.5):** Pipeline tách 39 mảnh Spine/Live2D, GPU `OriSpineRig`/`WolfSpineRig`, camera `Z=31.5`, Cổng Cổ Ngữ phủ rêu.
- [x] **T13 (CHG V4.6):** Nâng cấp `scripts/slice-spine-parts.py` tách **54 mảnh 2-khớp (`uarm/farm`, `thigh/shin`) + đuôi 3 đốt (`tail_1..3`)** cho A/B/C (bỏ toàn bộ kiếm/đoản kiếm) & sinh **3 sprite bệ gỗ phẳng mặt trên** `public/assets/v4/platforms/plat_{root,canopy,moss_stone}.png` (`topRatio = 0.15`).
- [x] **T14 (CHG V4.6):** Chậm nhịp *Ori* (`gravity = 16.5`, `moveSpeed = 4.8/5.8/4.3`), bỏ xoay tròn `doubleJumpSpin = 0`, siết bounding box bệ đứng `halfW = p.width * 0.46`, bổ sung unit test trong `tests/unit/v4-ori-exploration.spec.ts`.
- [x] **T15 (CHG V4.6):** Nâng cấp `OriSpineRig` chuyển mượt **2 chân ↔ 4 chân (`quadBlend`)**, **quất đuôi 3 đốt** kèm `DynamicBladeRibbon` bo mềm, **nhảy kép tự nhiên + vòng sóng khí 3D**.
- [x] **T16 (CHG V4.6):** Kéo camera toàn cảnh **`Z = 40.5`** (`fov = 42°`, `Toàn Cảnh [V]`), mở rộng backdrop `215×106` & cổ thụ `22–32m`, căn khít bệ gỗ `y = p.y`, bóng `heroShadow` bám đúng mặt bệ (`supportY`).
- [x] **T17 (CHG V4.6):** Kiểm chứng `typecheck`, `npm test` (`36/36`, `191/191`), `npm run build` (`766ms`), Playwright E2E `v4-ori-exploration.spec.ts` (`2/2`, `14.4s`, `0` lỗi console), soi trực quan từng ảnh & deploy GitHub Pages.
- [x] **T18 (CHG V4.7):** Khử cảm giác lơ lửng (trọng lực bất đối xứng `32.0 / 44.0`, Sói `30.0`, bóng tiếp xúc `2.55×0.72`) và chuyển mặc định toàn bộ 3 dạng sang **đứng/đi/chạy/đánh 4 chân khít mặt đất & bệ gỗ**.
- [x] **T19 (CHG V4.8):** Bù góc gốc từng chi (`calcLimbRestAngle`) + `bodyTilt` để cả 4 chân đối xứng tuyệt đối trên A/B/C; xây dựng hàm pha bước phi nước đại 4 pha thật (`evalQuadrupedLimb`: chống đẩy đất duỗi chân → nhấc thu chân gập khuỷu/gối về sau), uốn lưng nhịp nhàng, ổn định đầu, tăng `runCycle` (`1.65`) & damping chạy (`24`). Đã kiểm chứng `typecheck`, `36/36` unit tests (`191/191`), `build` (`734ms`), E2E (`2/2`, `13.8s`) và soi trực quan đủ 4 pha chạy.
