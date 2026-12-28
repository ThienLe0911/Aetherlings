> Status: Draft (Vertical Slice — Chờ Chủ dự án duyệt)

# Tasks — V3 Wide Panoramic Vertical Slice

- [x] **T1:** Tạo 4 tranh hội họa phong cách Ori (`bg_forest_wide`, `tree_ancient`, `foliage_props`, `monster_briar`) và tách nền PNG sạch bằng `scripts/extract-v3-art.py`.
- [x] **T2:** Hiện thực domain thuần (`src/v3/domain/{sliceTypes,sliceSim}.ts`) + unit test `tests/unit/v3-vertical-slice.spec.ts`.
- [x] **T3:** Hiện thực texture bộ phận nhân vật vẽ tay & smear-arc (`src/v3/engine/painterlyParts.ts`).
- [x] **T4:** Hiện thực khớp xương 2.5D + Verlet physics (`src/v3/engine/oriRig.ts`).
- [x] **T5:** Hiện thực `src/v3/engine/wideForestRenderer.ts` (parallax đa lớp, GLSL gió đung đưa, moonbeam, bokeh, `UnrealBloomPass` dịu).
- [x] **T6:** Hiện thực UI tối giản (`src/v3/styles/v3.css`, `src/v3/app/v3SliceController.ts`), nối `src/main.ts`.
- [x] **T7:** Chạy `typecheck`, `test`, `build`, E2E chụp ảnh rộng + chuỗi 4 khung đòn đánh, rà soát trực quan, push GitHub Pages để Chủ dự án duyệt.
