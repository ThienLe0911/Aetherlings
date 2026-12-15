> Status: Validated (2026-12-15)

# Tasks Lát 10 — Ký Ức Giấc Ngủ Của Đảo, Ngày/Đêm & Trận Trùm 2 Pha (`slice-10-island-sleep-story-daynight-and-phased-bosses`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-10-island-sleep-story-daynight-and-phased-bosses/spec.md)

---

## Danh sách Task

- [x] **T10.1 — Thiết kế TDD Unit Tests Lát 10 (`tests/unit/slice10-story-clock-bosses.spec.ts`)**
  - Bao phủ: 8 Ký Ức *Giấc Ngủ Của Đảo*, `worldClock` (chu kỳ ngày/đêm, ánh sáng, thời tiết nhẹ, không phạt ngủ), và `BattleSession` Trận Trùm 2 Pha tương thích ngược.

- [x] **T10.2 — Dữ liệu `src/data/memories.config.json` & đặt 8 `memory_echo` trong `src/data/map-items.config.json`**
  - Kiểm tra tọa độ không đè portal/obstacle/NPC, đủ khóa dịch VI/EN.

- [x] **T10.3 — Domain thuần `src/domain/worldClock.ts`, `src/domain/memoryJournal.ts` & Trận Trùm 2 Pha trong `src/domain/battleEngine.ts`**
  - Tách 100% logic khỏi DOM/UI; giữ mặc định `bossPhaseCount = 1`, `Math.floor(maxHp * 0.5)`, `LIGHTING_PRESETS` Zero-GC.

- [x] **T10.4 — Tích hợp `GameSessionController`, `WorldRenderer` (ánh sáng Ngày/Đêm & mưa nhẹ Zero-GC), `CompanionMenuView` (tab Ký Ức), `HudView` (`hud-clock`), `VictoryModalView`, `BattleView`, `main.ts` & i18n VI/EN**
  - Giao diện XSS-safe, nút `>= 48×48px`, mobile không tràn ngang, tự chuyển thời tiết theo buổi.

- [x] **T10.5 — Kiểm chứng E2E Playwright (`tests/e2e/slice10-story-clock-bosses.spec.ts`) & Ảnh chụp thị giác**
  - Desktop & Mobile `390×844` / `844×390`, `0` console error, không hồi quy Lát 1–9.
