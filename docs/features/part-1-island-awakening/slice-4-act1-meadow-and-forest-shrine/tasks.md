> Status: Validated (2026-12-15) — Delegated by Owner

# Kế hoạch Triển khai (Tasks) — Lát 4: `slice-4-act1-meadow-and-forest-shrine`

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-4-act1-meadow-and-forest-shrine/spec.md) · [Spec mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **Kiểm chứng đối chiếu:** [validation.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-4-act1-meadow-and-forest-shrine/validation.md)

```mermaid
flowchart LR
    T1["T-S4-01: 4 Bản Đồ Chương 1 & MapRegistry + Map Generator"] --> T2["T-S4-02: Floor Switch, Portals Đa Map & QuestEngine"]
    T2 --> T3["T-S4-03: Starter Ceremony, Trainer Battles & Multi-Map GameSession"]
    T3 --> T4["T-S4-04: StarterModal UI, HUD Quest Tracker, Map Cache Rebuild & VI/EN"]
    T4 --> T5["T-S4-05: Unit Tests, Playwright E2E Act 1 Walkthrough & /validate Lát 4"]
```

- [x] **T-S4-01: Tạo 4 Bản Đồ Chương 1 (`emerald_meadow`, `traveler_campfire`, `glowshroom_woods`, `sylvan_shrine`), `quests.config.json` & `src/domain/mapRegistry.ts`**
  - **Phụ thuộc:** Không.
  - **AC phủ:** `AC-S4-01`.
  - **Mã ca kiểm thử:** `TC-S4-01`, `TC-S4-02`.
  - **File dự kiến:** `scripts/generate-act1-maps.ts`, `src/data/maps/{emerald_meadow,traveler_campfire,glowshroom_woods,sylvan_shrine}.map.json`, `src/data/maps/starter_village.map.json`, `src/data/map-items.config.json`, `src/data/quests.config.json`, `src/domain/types.ts`, `src/domain/mapRegistry.ts`.

- [x] **T-S4-02: Hỗ Trợ Portal Đa Map, `floor_switch` Mở Cầu & `QuestEngine` (`src/domain/questEngine.ts`, `overworldSim.ts`)**
  - **Phụ thuộc:** `T-S4-01`.
  - **AC phủ:** `AC-S4-01`, `AC-S4-03`, `AC-S4-04`.
  - **Mã ca kiểm thử:** `TC-S4-03`, `TC-S4-04`, `TC-S4-05`.
  - **File dự kiến:** `src/domain/questEngine.ts`, `src/domain/overworldSim.ts`.

- [x] **T-S4-03: Tích Hợp Nghi Lễ Chọn Starter, Chuyển Cảnh Đa Bản Đồ, Đấu Huấn Luyện Viên & Lưu Map (`gameSession.ts`, `renderer.ts`, `audio.ts`)**
  - **Phụ thuộc:** `T-S4-02`.
  - **AC phủ:** `AC-S4-02`, `AC-S4-04`.
  - **Mã ca kiểm thử:** `TC-S4-06`, `TC-S4-07`, `TC-S4-08`.
  - **File dự kiến:** `src/app/gameSession.ts`, `src/engine/renderer.ts`, `src/engine/audio.ts`.

- [x] **T-S4-04: Giao Diện Chọn Starter (`starterModal.ts`), Quest HUD Tracker (`hud.ts`), CSS & Từ Điển Song Ngữ VI/EN**
  - **Phụ thuộc:** `T-S4-03`.
  - **AC phủ:** `AC-S4-02`, `AC-S4-04`, `AC-S4-05`.
  - **Mã ca kiểm thử:** `TC-S4-09`, `TC-S4-10`.
  - **File dự kiến:** `src/ui/starterModal.ts`, `src/ui/hud.ts`, `src/i18n/{vi,en}.json`, `src/styles/main.css`, `src/main.ts`.

- [x] **T-S4-05: Unit Tests, Playwright E2E Hành Trình Chương 1 (Desktop & Mobile `>= 48px`), Hồi Quy Lát 1–3 & `/validate` Độc Lập**
  - **Phụ thuộc:** `T-S4-04`.
  - **AC phủ:** `AC-S4-01`..`AC-S4-05`.
  - **Mã ca kiểm thử:** `TC-S4-01`..`TC-S4-11`.
  - **File dự kiến:** `tests/unit/slice4-act1-journey.spec.ts`, `tests/e2e/slice4-act1-shrine.spec.ts`, `tests/unit/qa-slice4-edge-cases.spec.ts`.
