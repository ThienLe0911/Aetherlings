> Status: Implemented (2026-12-29)

# Tasks — Lát 1: Khóa 2 Dạng + Save/Load v2 + Đền Trăng + Mảnh Linh Hồn & Modal

- [x] **T1:** Gỡ bỏ hoàn toàn `Phượng Linh` (`hero_phoenix_moonlit.glb`, nhánh `'fox'` trong `src/v4/**`, cập nhật `ASSETS_CREDITS.md`).
- [x] **T2:** Mở rộng `explorationTypes.ts` và viết domain thuần `src/v4/domain/saveSystem.ts` (`schemaVersion: 2`, bonus, upgrade, completion %, sanitize JSON).
- [x] **T3:** Tích hợp Đền Trăng, Mảnh Linh Hồn ẩn, Tinh Hoa & sync `applySaveToState`/`extractSaveFromState` vào `explorationSim.ts`.
- [x] **T4:** Render 3D Đền Trăng & Mảnh Linh Hồn xoay trên `oriWorldRenderer.ts`.
- [x] **T5:** Thêm HUD `✦ Tinh Hoa` / `◆ Mảnh`, nút `Bản Đồ [Tab]` và Modal XSS-safe (Bản Đồ 5 Vùng / Đền Nâng Cấp / Nhật Ký & Lưu Trữ) trong `v4ExplorationController.ts` + `v4.css`.
- [x] **T6:** Viết unit test `v7-save-and-progression.spec.ts`, cập nhật unit & E2E V4, kiểm chứng `typecheck`, `npm test` (`37/37`, `196/196 PASS`), `npm run build`, Playwright E2E (`2/2 PASS`) + soi ảnh trực quan, commit & deploy GitHub Pages.
