> Status: Draft (Vertical Slice V4.5 — Chờ Chủ dự án duyệt)

# Tasks — V4/V4.5 Thung Lũng Cổ Thụ

- [x] **T1:** Hiện thực domain thuần (`src/v4/domain/{explorationTypes,explorationSim}.ts`) + unit test `tests/unit/v4-ori-exploration.spec.ts`.
- [x] **T2:** Hiện thực `src/v4/engine/ikMath.ts` (2-Bone IK + VerletChain + easing).
- [x] **T3:** Hiện thực `src/v4/engine/oriSkeletonPainter.ts` (`512×512` V4.0 — đã được thay bằng `OriSpineRig` ở V4.5).
- [x] **T4:** Hiện thực `src/v4/engine/wolfSkeletonPainter.ts` (`512×384` V4.0 — đã được thay bằng `WolfSpineRig` ở V4.5).
- [x] **T5:** Hiện thực `src/v4/engine/oriWorldRenderer.ts` (thung lũng ~95m parallax, tường gai, 3 ấn, bia ký ức, cổng cổ ngữ, trái tim ký ức).
- [x] **T6:** Hiện thực UI tối giản (`src/v4/styles/v4.css`, `src/v4/app/v4ExplorationController.ts`), nối `src/main.ts` & `index.html`.
- [x] **T7:** Verify V4.0 `typecheck`, `test`, `build`, E2E & deploy GitHub Pages.
- [x] **T8 (CHG V4.5):** Viết `scripts/slice-spine-parts.py` tách 39 mảnh bộ phận vẽ tay mềm biên (`public/assets/v4/spine/*.png` + `manifest.json` + `src/v4/engine/spineManifest.ts`) & kiểm chứng `v45_spine_parts_proof.jpg`.
- [x] **T9 (CHG V4.5):** Tinh chỉnh nhịp độ & vật lý *Ori* êm hơn ~35% trong `src/v4/domain/explorationSim.ts`.
- [x] **T10 (CHG V4.5):** Xây dựng `src/v4/engine/{spineRigUtils,oriSpineRig,wolfSpineRig}.ts` (cây xương `THREE.Group`, `DeformableSpriteMesh` Live2D, `DynamicBladeRibbon` shader mượt) & gắn vào `oriWorldRenderer.ts`.
- [x] **T11 (CHG V4.5):** Mở rộng camera siêu rộng `Z = 31.5` (`fov = 40°`, `Siêu Rộng [V]`), mở rộng backdrop `170×82`, cổ thụ `18.5–25.5m`, lá tiền cảnh parallax, và nâng cấp texture Cổng Cổ Ngữ/Bia Đá phủ rêu.
- [x] **T12 (CHG V4.5):** Tối ưu `step()` debug chỉ render WebGL khung cuối, chạy xanh `typecheck`, `npm test` (`36/36`, `191/191`), `npm run build`, Playwright E2E `v4-ori-exploration.spec.ts` (`2/2` trong `22.0s`), kiểm chứng trực quan ảnh và deploy GitHub Pages chờ duyệt.
