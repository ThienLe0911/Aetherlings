> Status: Validated (2026-12-15)

# Validation Plan & Results — Lát 10 (`slice-10-island-sleep-story-daynight-and-phased-bosses`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-10-island-sleep-story-daynight-and-phased-bosses/spec.md)
- **Tasks dẫn chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-10-island-sleep-story-daynight-and-phased-bosses/tasks.md)

---

## Bảng Ca Kiểm Thử (Test Cases)

| Mã Ca | AC | Điều kiện / Input | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| **TC-S10-01** | AC-S10-01 | Kiểm tra 8 Ký Ức `memories.config.json`, `discoverMemory()`, 8 `memory_echo` trên map & Save/Load | Đủ 8 ký ức VI/EN, không ghi trùng, vị trí hợp lệ trên map, lưu bền vững qua Save/Load | **PASS** (`slice10-story-clock-bosses.spec.ts`, `qa-slice10-edge-cases.spec.ts`) |
| **TC-S10-02** | AC-S10-02 | Kiểm tra `advanceWorldClock()`, `getTimePeriod()`, `getDayNightLighting()`, chuyển thời tiết | Chu kỳ `morning`/`afternoon`/`dusk`/`night` & thời tiết hoạt động đúng, không phạt ngủ | **PASS** (`slice10-story-clock-bosses.spec.ts`, `qa-slice10-edge-cases.spec.ts`) |
| **TC-S10-03** | AC-S10-03 | Trận Boss `bossPhaseCount: 2` vs trận thường `bossPhaseCount: 1` | Hạ HP còn `<= 50%` (>0) chuyển Pha 2 + bật lá chắn, phá bằng `perfect`/`good` hoặc `choosePurify()`; mặc định `1` giữ nguyên | **PASS** (`slice10-story-clock-bosses.spec.ts`, `qa-slice10-edge-cases.spec.ts`) |
| **TC-S10-04** | AC-S10-04 | Kiểm tra tab `memories` (`tab-memories`), `hud-clock`, `VictoryModalView`, `BattleView`, `vi/en.json` | XSS-safe, nút `>= 48×48px`, mobile không tràn ngang, VI/EN đối xứng | **PASS** (bao gồm `VictoryModalView` & banner Pha 2 trong `BattleView`) |
| **TC-S10-05** | AC-S10-05 | Playwright E2E Desktop `1280×720` & Mobile `390×844` / `844×390` | Mở Ký Ức -> Xem tab Nhật ký -> Bật Đêm/Mưa -> Đánh Boss Pha 2 -> Reload giữ nguyên, `0` console error | **PASS** (`slice10-story-clock-bosses.spec.ts`: `2/2` pass; full E2E `21/21` pass) |

---

## Tổng kết Kiểm chứng Độc lập (2026-12-15)
- `npm run typecheck`: **PASS** (`0` lỗi).
- `npm test`: **PASS** (`30/30` test files, `139/139` tests, gồm `tests/unit/qa-slice10-edge-cases.spec.ts` `4/4` tests).
- `npm run build`: **PASS** (`tsc --noEmit && vite build`).
- `npm run test:e2e`: **PASS** (`21/21` tests — Desktop `1280×720` & Mobile `390×844` / `844×390`, `0` console/page error).
- `spdd-reviewer`: **0 BLOCKER** (1 HIGH hardcode đường dẫn E2E & 4 MEDIUM về `cycleWeatherForPeriod`, `Math.floor`, unit test nhánh Action Command, và đồng bộ `tab-memories`/Boss IDs trong spec đã được xử lý sạch).
- **Ca kiểm tay (Manual trên thiết bị thật):** Kiểm tra trực quan ánh sáng HD Ngày/Chiều/Đêm, mưa nhẹ trên màn hình điện thoại thật và chạm các nút trên `hud-clock` / tab `Ký Ức Đảo`.
