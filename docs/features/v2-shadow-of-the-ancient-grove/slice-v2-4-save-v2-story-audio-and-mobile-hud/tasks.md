> Status: Validated (2026-12-28)

# Tasks — Lát V2-4: SaveDataV2, Audio, i18n, Mobile HUD & Controller

- [x] **T1:** Viết test đỏ `tests/unit/v2-save-i18n-session.spec.ts` kiểm chứng AC-1..AC-3.
- [x] **T2:** Tạo `src/v2/domain/saveV2.ts` (validate, load/save, export/import, `applyStageClearToSave`).
- [x] **T3:** Tạo `src/v2/i18n/{vi,en}.json` & `src/v2/i18n/i18nV2.ts` đối xứng 100%.
- [x] **T4:** Tạo `src/v2/engine/audioV2.ts` (WebAudio dark ambient + combat SFX).
- [x] **T5:** Tạo bộ UI XSS-safe (`src/v2/ui/*.ts`) + stylesheet responsive (`src/v2/styles/v2.css`).
- [x] **T6:** Tạo `src/v2/app/v2GameController.ts`, cập nhật `src/main.ts` & `index.html`, chạy `typecheck`, `test`, `build`.
