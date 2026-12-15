> Status: Validated (2026-12-15) — Delegated by Owner

# Validation Plan & Results — Lát 5: Chương 2 (`slice-5-act2-harbor-and-tidal-shrine`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-5-act2-harbor-and-tidal-shrine/spec.md)
- **Tasks dẫn chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-5-act2-harbor-and-tidal-shrine/tasks.md)

---

## Bảng Ca Kiểm Thử (Test Cases)

| Mã Ca | AC | Điều kiện / Input | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| **TC-S5-01** | AC-S5-01 | Chạy `validateWorldMapsBundle` trên 8 map (`starter_village`..`tidal_grotto_shrine`) cùng `vi.json`, `en.json` & `characters.config.json` | `valid === true`, `errors.length === 0`, mọi portal 2 chiều, encounter & spriteId NPC hợp lệ | Đạt (`slice5-act2-harbor-tidal.spec.ts`, `qa-slice5-edge-cases.spec.ts`) |
| **TC-S5-02** | AC-S5-02 | Đi vào `shrine_to_harbor` trên `sylvan_shrine` khi thiếu `flag_badge_forest` vs đã có `flag_badge_forest`; nghỉ ở `harbor_rest_bench` | Thiếu cờ bị chặn; đủ cờ chuyển sang `harbor_town`; nghỉ hồi 100% HP/STA và cập nhật `lastHavenRespawn` | Đạt (`slice5-act2-harbor-tidal.spec.ts`) |
| **TC-S5-03** | AC-S5-03 | Tương tác Ngư dân Tâm lấy `dew_tea_leaf` → giao cho Bà chủ Mai (`sq_01`); mở `coast_relic_chest` → báo Học giả An (`sq_02`); mở 10 loài AetherDex → nói chuyện Khoa (`sq_03`) | Trao thưởng đúng item & Coins, bật cờ hoàn thành, không cho nhận lặp vô hạn | Đạt (`slice5-act2-harbor-tidal.spec.ts`, `qa-slice5-edge-cases.spec.ts`) |
| **TC-S5-04** | AC-S5-04 | Trên `tidal_grotto_shrine`, bước lên trụ theo 3 thứ tự (`p1→p2→p3`, `p3→p2→p1`, `p2→p3→p1`); save/load JSON vòng lặp | 1–2 trụ thì cầu vẫn `WATER`; đủ 3 trụ cầu chuyển `WOOD_BRIDGE` + `WALKABLE` và giữ nguyên sau Export/Import Save JSON | Đạt (`slice5-act2-harbor-tidal.spec.ts`, `qa-slice5-edge-cases.spec.ts`) |
| **TC-S5-05** | AC-S5-05 | Hạ đội hình **Thủy Sư Hải (Marina)** (`pebblecrab` 17, `mistjelly` 17, `tidaldrake` 18) | Chặn bắt/chặn chạy trong trận; thắng nhận `tidal_seal`, `flag_badge_tidal`, Coins, Auto-save | Đạt (`qa-slice5-edge-cases.spec.ts`, `slice5-act2-shrine.spec.ts`) |
| **TC-S5-06** | AC-S5-05 | Playwright E2E Desktop `1280×720` & Mobile `390×844`: luồng Chương 2, reload giữ nguyên, `0` console error | E2E Pass, ảnh chụp thị giác sắc nét, toàn bộ test Lát 1–4 pass | Đạt (`11/11` E2E PASS, `20.4s`) |

---

## Tổng kết Kiểm chứng Độc lập (`/validate`)
- **Reviewer (`spdd-reviewer`)**: Phát hiện 2 lỗi HIGH (`TileId` `13/14/15` vs `17/18/19` làm tàng hình ghế/đèn/viền đá và `spriteId` NPC Chương 2 fallback thành `hero`), 2 MEDIUM (`quest.act2_complete`, `shop.title_harbor`) và các điểm LOW (màu nền `cavern`, viewport-cull `decorTiles`, `applySaveSnapshot` đồng bộ BGM/quest) — **đã sửa triệt để 100%**.
- **QA (`spdd-qa`)**: Bổ sung `tests/unit/qa-slice5-edge-cases.spec.ts` (`6/6` ca edge-case pass); phát hiện timeout khi chạy 5 worker song song → điều chỉnh `workers: 2` / `timeout: 45000` trong `playwright.config.ts`.
- **Kết quả sau sửa cuối**:
  - `npm run typecheck`: `0` lỗi
  - `npm test`: `20/20` file, `93/93` tests PASS
  - `npm run build`: PASS (`dist/`)
  - `npm run test:e2e`: `11/11` Playwright E2E PASS (`20.4s`), ảnh chụp `slice5_harbor_desktop.png` & `slice5_tidal_shrine_desktop.png` xác nhận hiển thị sắc nét.
