> Status: Validated (2026-12-15) — Delegated by Owner

# Kế hoạch Triển khai (Tasks) — Lát 3: `slice-3-save-state-and-rest-havens`

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-3-save-state-and-rest-havens/spec.md) · [Spec mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **Kiểm chứng đối chiếu:** [validation.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-3-save-state-and-rest-havens/validation.md)

```mermaid
flowchart LR
    T1["T-S3-01: SaveDataV1 Validation & ShopSystem (Pure Domain)"] --> T2["T-S3-02: Rest Haven Events & SaveStorageService + Session Hooks"]
    T2 --> T3["T-S3-03: NPC Thương Nhân, Từ điển VI/EN & Audio Haven"]
    T3 --> T4["T-S3-04: SaveModal, ShopModal, Title Continue & HUD Save"]
    T4 --> T5["T-S3-05: Unit Tests, Playwright E2E Cross-Reload & /validate Lát 3"]
```

- [x] **T-S3-01 `[parallel]`: Hệ Thống Schema/Validation Save (`src/domain/saveSystem.ts`) & Logic Cửa Hàng (`src/domain/shopSystem.ts`)**
  - **Phụ thuộc:** Không.
  - **AC phủ:** `AC-S3-01`, `AC-S3-03`.
  - **Mã ca kiểm thử:** `TC-S3-01`, `TC-S3-02`, `TC-S3-05`, `TC-S3-06`.
  - **File dự kiến:** `src/domain/saveSystem.ts`, `src/domain/shopSystem.ts`, `src/domain/types.ts`.

- [x] **T-S3-02: Khoảng Nghỉ Lửa Trại/Ghế (`overworldSim.ts`), `SaveStorageService` (`src/app/saveStorage.ts`) & Đồng Bộ `GameSessionController`**
  - **Phụ thuộc:** `T-S3-01`.
  - **AC phủ:** `AC-S3-01`, `AC-S3-02`.
  - **Mã ca kiểm thử:** `TC-S3-03`, `TC-S3-04`, `TC-S3-07`, `TC-S3-08`.
  - **File dự kiến:** `src/domain/overworldSim.ts`, `src/domain/creatureProgression.ts` *(restoreDex helper)*, `src/app/saveStorage.ts`, `src/app/gameSession.ts`.

- [x] **T-S3-03: NPC Thương Nhân Làng (`npc_merchant_lan`), Từ Điển VI/EN & Âm Thanh Hồi Phục / Giao Dịch**
  - **Phụ thuộc:** `T-S3-02`.
  - **AC phủ:** `AC-S3-02`, `AC-S3-03`.
  - **Mã ca kiểm thử:** `TC-S3-05`, `TC-S3-09`.
  - **File dự kiến:** `src/data/maps/starter_village.map.json`, `src/i18n/vi.json`, `src/i18n/en.json`, `src/engine/audio.ts`, `src/engine/particles.ts`.

- [x] **T-S3-04: Giao Diện Lưu/Tải/Export/Import (`saveModal.ts`), Cửa Hàng (`shopModal.ts`), Nút Tiếp Tục trên `TitleScreenView` & `HudView`**
  - **Phụ thuộc:** `T-S3-03`.
  - **AC phủ:** `AC-S3-01`, `AC-S3-03`, `AC-S3-04`.
  - **Mã ca kiểm thử:** `TC-S3-10`, `TC-S3-11`.
  - **File dự kiến:** `src/ui/saveModal.ts`, `src/ui/shopModal.ts`, `src/ui/titleScreen.ts`, `src/ui/hud.ts`, `src/styles/main.css`, `src/main.ts`.

- [x] **T-S3-05: Unit Tests, Playwright E2E (Reload Persistence, Shop, Haven, Export/Import & Mobile `>=48px`), Hồi quy Lát 1–2 & `/validate` Độc Lập**
  - **Phụ thuộc:** `T-S3-04`.
  - **AC phủ:** `AC-S3-01`..`AC-S3-04`.
  - **Mã ca kiểm thử:** `TC-S3-01`..`TC-S3-12`.
  - **File dự kiến:** `tests/unit/slice3-save-haven-shop.spec.ts`, `tests/e2e/slice3-save-shop-haven.spec.ts`, `tests/unit/qa-slice3-edge-cases.spec.ts`.
