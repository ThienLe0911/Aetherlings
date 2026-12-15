> Status: Validated (2026-12-15) — Delegated by Owner

# Kế hoạch Triển khai (Tasks) — Lát 2: `slice-2-battle-capture-and-training`

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-2-battle-capture-and-training/spec.md) · [Spec mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **Kiểm chứng đối chiếu:** [validation.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-2-battle-capture-and-training/validation.md)
- **Repo sở hữu:** `Aetherlings` (`/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings`)

```mermaid
flowchart LR
    T1["T-S2-01: 24 Loài, 28 Chiêu, Items, i18n & creatures_sheet"] --> T2["T-S2-02 [parallel]: Hệ 6 Nguyên tố & Progression/Dex/Kho"]
    T1 --> T3["T-S2-03 [parallel]: Battle FSM, Action Command & Cỏ cao"]
    T2 --> T4["T-S2-04: Audio Battle, GameSession & Battle Renderer"]
    T3 --> T4
    T4 --> T5["T-S2-05: Battle UI & Menu Đội Hình / Túi Đồ / AetherDex"]
    T5 --> T6["T-S2-06: Unit Tests, Playwright E2E & /validate"]
```

- [x] **T-S2-01: Dữ liệu 24 Tinh Linh, 28 Chiêu thức, Vật phẩm mở rộng, Từ điển VI/EN, Bãi cỏ cao & `creatures_sheet.png`**
  - **Phụ thuộc:** Không.
  - **AC phủ:** `AC-S2-01`, `AC-S2-06` (dữ liệu bãi cỏ).
  - **Mã ca kiểm thử:** `TC-S2-01`, `TC-S2-02`.
  - **File dự kiến:** `src/domain/types.ts`, `src/domain/dataLoader.ts`, `src/data/creatures.config.json`, `src/data/moves.config.json`, `src/data/items.config.json`, `src/data/maps/starter_village.map.json`, `src/i18n/{vi,en}.json`, `scripts/generate-sprites.ts`, `public/assets/sprites/{creatures_sheet.png,atlas.json}`, `tests/unit/camera-transition.spec.ts` *(cập nhật assert số sheet `>= 4`)*.

- [x] **T-S2-02 `[parallel]`: Bảng 6 Nguyên tố (`elementChart.ts`) & Quản lý Đội hình / Kho / Tiến hóa / AetherDex (`creatureProgression.ts`)**
  - **Phụ thuộc:** `T-S2-01`.
  - **AC phủ:** `AC-S2-02`, `AC-S2-04`, `AC-S2-05`, `AC-S2-07`.
  - **Mã ca kiểm thử:** `TC-S2-03`, `TC-S2-07`, `TC-S2-08`, `TC-S2-11`.
  - **File dự kiến:** `src/domain/elementChart.ts`, `src/domain/creatureProgression.ts`.

- [x] **T-S2-03 `[parallel]`: Máy Trạng Thái Chiến Đấu (`battleEngine.ts`), Action Command & Gặp Quái Cỏ Cao (`overworldSim.ts`)**
  - **Phụ thuộc:** `T-S2-01`.
  - **AC phủ:** `AC-S2-02`, `AC-S2-03`, `AC-S2-04`, `AC-S2-05`, `AC-S2-06`.
  - **Mã ca kiểm thử:** `TC-S2-04`, `TC-S2-05`, `TC-S2-06`, `TC-S2-09`, `TC-S2-10`.
  - **File dự kiến:** `src/domain/battleEngine.ts`, `src/domain/overworldSim.ts`.

- [x] **T-S2-04: Âm thanh Trận Đấu (`audio.ts`), Điều phối Phiên (`gameSession.ts`) & Battle Dual-Layer Renderer (`renderer.ts`)**
  - **Phụ thuộc:** `T-S2-02`, `T-S2-03`.
  - **AC phủ:** `AC-S2-06`.
  - **Mã ca kiểm thử:** `TC-S2-11`, `TC-S2-12`.
  - **File dự kiến:** `src/engine/audio.ts`, `src/engine/renderer.ts`, `src/app/gameSession.ts`, `src/main.ts`.

- [x] **T-S2-05: Giao diện Trận Đấu (`battleView.ts`), Menu Đội Hình / Túi Đồ / AetherDex (`companionMenu.ts`), HUD & CSS Stardew**
  - **Phụ thuộc:** `T-S2-04`.
  - **AC phủ:** `AC-S2-06`, `AC-S2-07`.
  - **Mã ca kiểm thử:** `TC-S2-12`, `TC-S2-13`, `TC-S2-14`.
  - **File dự kiến:** `src/ui/battleView.ts`, `src/ui/companionMenu.ts`, `src/ui/hud.ts`, `src/styles/main.css`, `src/main.ts`.

- [x] **T-S2-06: Kiểm thử Unit (`Vitest`), E2E Playwright Desktop & Mobile (`TC-S2-12..14`) & `/validate` Độc Lập Lát 2**
  - **Phụ thuộc:** `T-S2-05`.
  - **AC phủ:** `AC-S2-01`..`AC-S2-07`.
  - **Mã ca kiểm thử:** `TC-S2-01`..`TC-S2-14`.
  - **File dự kiến:** `tests/unit/slice2-battle-progression.spec.ts`, `tests/e2e/slice2-battle-and-dex.spec.ts`, `tests/unit/qa-slice2-edge-cases.spec.ts`.
