> Status: Validated (2026-12-15) — Delegated by Owner

# Tasks Lát 6 — Chương 3: Suối Nước Nóng, Đỉnh Lôi Sơn, Chung Kết & Hậu Truyện (`slice-6-act3-summit-finale-and-epilogue`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-6-act3-summit-finale-and-epilogue/spec.md)

---

## Danh sách Task

- [x] **T6.1 — Thiết kế TDD Test Suite cho Chương 3 & Finale (`tests/unit/slice6-act3-finale.spec.ts`)**
  - Bao phủ: kiểm định 11 bản đồ Phần 1 + portal 2 chiều, `tidal_grotto_shrine -> sky_hotspring_haven`, Điện Pha Lê triệu hồi `#023 Crystag`, giải đố 2 công tắc Lôi Quang, Boss Volt (`storm_seal`), chặn/đấu Hộ Pháp Aetherion (`part1Cleared`), Bia Cổng Cổ Đại Phương Bắc (`northernAstralGateInspected` + `astralRelicShards`), Export/Import `SaveDataV1` JSON.
  - Độc lập, chạy trước để xác nhận **ĐỎ**.

- [x] **T6.2 — Dữ liệu Vật phẩm, Nhiệm vụ & 3 Bản đồ Chương 3 (`sky_hotspring_haven`, `storm_summit_sanctum`, `northern_astral_gate`)**
  - Cập nhật `src/data/items.config.json` (`storm_seal`, `aether_charm`), `src/data/quests.config.json` (`mq_06..mq_08`, `sq_04..sq_05`), `src/i18n/{vi,en}.json`.
  - Tạo `scripts/generate-act3-maps.ts` nối cổng Đông `tidal_grotto_shrine` → `sky_hotspring_haven` → `storm_summit_sanctum` → `northern_astral_gate` và cập nhật `map-items.config.json`, `mapRegistry.ts`.

- [x] **T6.3 — Logic Điện Pha Lê, Yêu cầu Boss Finale & Bia Cổng Phương Bắc (`types.ts`, `overworldSim.ts`, `gameSession.ts`)**
  - Mở rộng `OverworldSimulation` xử lý `crystal_altar`, `astral_monument`, `requiresFlagOnChallenge` trên NPC Boss, phát `summon_wild_requested` & `astral_monument_inspected`.
  - Nối `GameSessionController` xử lý `triggersPart1Finale` → `expansionHooks.part1Cleared = true` + mở `VictoryModalView`, `astralRelicShards` & `northernAstralGateInspected`, bảng màu `summit` trong `renderer.ts`.

- [x] **T6.4 — Giao diện Đại Sảnh Vinh Danh (`src/ui/victoryModal.ts`) & Nút `48×48px`**
  - Hiển thị 3 Ấn Nguyên Tố, đội hình Champions, thời gian chơi, nút Tiếp tục Hậu truyện (`>= 48×48px`), gắn vào `src/main.ts` và `styles/main.css`.

- [x] **T6.5 — Kiểm chứng E2E Playwright Desktop & Mobile (`tests/e2e/slice6-act3-finale.spec.ts`)**
  - Xác nhận trọn luồng Chương 3: Suối Nước Nóng → Đỉnh Lôi Sơn mở cầu Lôi Quang → hạ Boss Volt → hạ Hộ Pháp Aetherion → kiểm tra `victory-modal` → vào Cổng Cổ Đại Phương Bắc khảo sát Bia → Export Save JSON chứa `part1Cleared: true` & `northernAstralGateInspected: true` + Mobile check & chụp ảnh thị giác.
