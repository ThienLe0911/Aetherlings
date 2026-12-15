> Status: Validated (2026-12-15) — Delegated by Owner

# Tasks Lát 7 — Kỹ Năng Tinh Linh & Quái Hiện Hữu (`slice-7-field-skills-and-roaming-creatures`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-7-field-skills-and-roaming-creatures/spec.md)

---

## Danh sách Task

- [x] **T7.1 — Thiết kế TDD Unit Tests Lát 7 (`tests/unit/slice7-field-skills-roaming.spec.ts`)**
  - Kiểm chứng 6 hệ Field Skill, mở `unlockTiles` + nhận `reward` + persistent sau Save/Load, từ chối khi thiếu hệ, sinh & di chuyển `RoamingCreatureSystem`, tắt cỏ cao ngẫu nhiên khi có roaming, tách biệt `gentle` vs `corrupted`, validation 11 map.

- [x] **T7.2 — Domain `fieldSkills.ts`, `roamingCreatures.ts`, mở rộng `types.ts`, `overworldSim.ts` & `mapRegistry.ts`**
  - Thuần 100% TypeScript trong `src/domain/`.

- [x] **T7.3 — Dữ liệu vật cản `map-items.config.json` & Song ngữ `vi/en.json`**
  - Bổ sung `field_obstacle` tại `emerald_meadow`, `glowshroom_woods`, `cliffside_coast`, `tidal_grotto_shrine`, `storm_summit_sanctum`.

- [x] **T7.4 — Nối `gameSession.ts`, `input.ts` (`KeyF`), `virtualPad.ts` (`touch-btn-skill >= 48px`) & `renderer.ts`**
  - Vẽ vật cản theo loại & vẽ Tinh Linh roaming từ `creatures_sheet.png` (Y-sorted, Zero-GC, tỷ lệ `32×32` nguyên pixel kèm icon `zZ`/`♪`).

- [x] **T7.5 — Kiểm chứng E2E Playwright (`tests/e2e/slice7-field-skills-roaming.spec.ts`) & Ảnh chụp thị giác**
  - Desktop + Mobile (`>= 48px`), `0` console error, không hồi quy suite Lát 1–6.
