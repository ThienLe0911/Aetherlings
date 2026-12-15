> Status: Validated (2026-12-15) — Delegated by Owner

# Validation Plan & Results — Lát 6: Chương 3 & Finale (`slice-6-act3-summit-finale-and-epilogue`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-6-act3-summit-finale-and-epilogue/spec.md)
- **Tasks dẫn chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-6-act3-summit-finale-and-epilogue/tasks.md)

---

## Bảng Ca Kiểm Thử (Test Cases)

| Mã Ca | AC | Điều kiện / Input | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| **TC-S6-01** | AC-S6-01 | Chạy `validateWorldMapsBundle` trên 11 map (`starter_village`..`northern_astral_gate`) cùng `vi.json`, `en.json` & `characters.config.json` | `valid === true`, `errors.length === 0`, mọi portal 2 chiều, encounter & spriteId hợp lệ | Đạt (`slice6-act3-finale.spec.ts`, `qa-slice6-edge-cases.spec.ts`) |
| **TC-S6-02** | AC-S6-02 | Kiểm tra cổng Đông `tidal_to_hotspring` (thiếu vs đủ `flag_badge_tidal`); nghỉ ở `hotspring_rest_bench`; chạm Điện Pha Lê (`hotspring_crystal_altar`) & Side Quest `sq_04_dex_18`, `sq_05_crystag_mystery` | Chặn nếu thiếu cờ; hồi 100% HP/STA; Điện Pha Lê vào trận wild `#023 Crystag` Lv.21; Quest trao thưởng đúng | Đạt (`slice6-act3-finale.spec.ts`, `qa-slice6-edge-cases.spec.ts`) |
| **TC-S6-03** | AC-S6-03 | Trên `storm_summit_sanctum`, dẫm 1 vs đủ 2 công tắc Lôi Quang; hạ **Lôi Sư Phong (Volt)** | Đủ 2 công tắc mở cầu (`flag_storm_bridge_open`); thắng Volt nhận `storm_seal`, `flag_badge_storm` | Đạt (`slice6-act3-finale.spec.ts`, `qa-slice6-edge-cases.spec.ts`) |
| **TC-S6-04** | AC-S6-04 | Thách đấu **Hộ Pháp Aetherion** khi thiếu `flag_badge_storm` vs khi đủ cờ; đánh bại đội hình Finale | Thiếu cờ bị từ chối bằng đối thoại; thắng đặt `flag_part1_cleared`, `expansionHooks.part1Cleared = true`, mở `victoryModalOpen` | Đạt (`slice6-act3-finale.spec.ts`, `qa-slice6-edge-cases.spec.ts`) |
| **TC-S6-05** | AC-S6-05 | Vào `northern_astral_gate`, khảo sát Bia Cổng Phương Bắc (`northern_astral_monument`), Export & Import Save JSON | `expansionHooks.northernAstralGateInspected === true`, `'astral_shard_north'` không trùng lặp, giữ nguyên sau vòng Export/Import | Đạt (`slice6-act3-finale.spec.ts`, `qa-slice6-edge-cases.spec.ts`) |
| **TC-S6-06** | AC-S6-05 | Playwright E2E Desktop `1280×720` & Mobile `390×844`: trọn luồng Finale → Victory Modal → Astral Gate → Save JSON & reload, `0` console error | E2E Pass, ảnh chụp thị giác sắc nét, toàn bộ test Lát 1–5 không hồi quy | Đạt (`13/13` E2E PASS, `28.1s`) |

---

## Tổng kết Kiểm chứng Độc lập (`/validate`)
- **Reviewer (`spdd-reviewer`)**: Phát hiện 1 HIGH (XSS qua `innerHTML` ở `VictoryModalView`), 1 MEDIUM (`innerHTML` ở `ShopModalView`) và các điểm LOW (nền viền ngoài biên map `summit` trong `renderer.ts`, truyền `setsExpansionHook` động từ JSON, bổ sung check Shop Hotspring trong E2E) — **đã sửa triệt để 100%**.
- **QA (`spdd-qa`)**: Bổ sung `tests/unit/qa-slice6-edge-cases.spec.ts` (`6/6` ca edge-case pass).
- **Kết quả kiểm tra toàn cục sau sửa cuối**:
  - `npm run typecheck`: `0` lỗi
  - `npm test`: `22/22` file, `103/103` tests PASS
  - `npm run build`: PASS (`dist/`)
  - `npm run test:e2e`: `13/13` Playwright E2E PASS (`28.1s`), ảnh chụp `slice6_hotspring_desktop.png`, `slice6_victory_desktop.png`, `slice6_astral_gate_desktop.png` xác nhận hiển thị sắc nét.
