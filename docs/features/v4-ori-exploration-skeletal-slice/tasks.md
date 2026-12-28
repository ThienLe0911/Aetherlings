> Status: Draft (Vertical Slice — Chờ Chủ dự án duyệt)

# Tasks — V4 Thung Lũng Cổ Thụ

- [x] **T1:** Hiện thực domain thuần (`src/v4/domain/{explorationTypes,explorationSim}.ts`) + unit test `tests/unit/v4-ori-exploration.spec.ts`.
- [x] **T2:** Hiện thực `src/v4/engine/ikMath.ts` (2-Bone IK + VerletChain + easing).
- [x] **T3:** Hiện thực `src/v4/engine/oriSkeletonPainter.ts` (`512×512` dynamic IK + Verlet + blade smear ribbon).
- [x] **T4:** Hiện thực `src/v4/engine/wolfSkeletonPainter.ts` (`512×384` quadruped 4-leg IK + Verlet tail + jaw/spine).
- [x] **T5:** Hiện thực `src/v4/engine/oriWorldRenderer.ts` (thung lũng ~95m parallax, tường gai, 3 ấn, bia ký ức, cổng cổ ngữ, trái tim ký ức).
- [x] **T6:** Hiện thực UI tối giản (`src/v4/styles/v4.css`, `src/v4/app/v4ExplorationController.ts`), nối `src/main.ts` & `index.html`.
- [x] **T7:** Verify `typecheck`, `test`, `build`, E2E chụp dải chứng minh 6 khung + kiểm tra trực quan + deploy GitHub Pages chờ duyệt.
