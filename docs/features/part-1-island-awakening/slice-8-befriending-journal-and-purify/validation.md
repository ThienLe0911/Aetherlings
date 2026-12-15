> Status: Validated (2026-12-15)

# Validation Plan & Results — Lát 8 (`slice-8-befriending-journal-and-purify`)

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-8-befriending-journal-and-purify/spec.md)
- **Tasks dẫn chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-8-befriending-journal-and-purify/tasks.md)

---

## Bảng Ca Kiểm Thử (Test Cases)

| Mã Ca | AC | Điều kiện / Input | Kết quả mong đợi | Trạng thái |
| :--- | :--- | :--- | :--- | :--- |
| **TC-S8-01** | AC-S8-01 | Kiểm tra file Save Lát 1–6 không có `caretakerState` vs Save mới có `caretakerState` & payload sai | Save cũ & mới hợp lệ; payload sai bị `validateSaveDataV1` từ chối | **PASS** (`slice8-befriend-purify.spec.ts`, `qa-slice8-edge-cases.spec.ts`) |
| **TC-S8-02** | AC-S8-02 | Quan sát + Cho ăn Tinh Linh `gentle` bằng món thường (`+25`) & món ưa thích (`+50`) tới `100` | Trừ đúng item, bond chạm `100` thu nhận vào Đội/Box + `markCaught` Dex + giữ qua Save/Load | **PASS** (`slice8-befriend-purify.spec.ts`, `qa-slice8-edge-cases.spec.ts`) |
| **TC-S8-03** | AC-S8-03 | Trận `isCorrupted: true`: gọi `choosePurify()` tích thanh `purifyProgress -> 100`; gọi trên Trainer thường; kiểm `timingMode: 'chill'` | Trận Vẩn Đục chuyển `'purified'` thưởng EXP; Trainer thường bị từ chối không mất lượt; `'chill'` `1.85×` hoạt động | **PASS** (`slice8-befriend-purify.spec.ts`, `qa-slice8-edge-cases.spec.ts`) |
| **TC-S8-04** | AC-S8-04 | Kiểm tra `BefriendModalView`, nút `battle-btn-purify`, tab AetherDex `observedSpecies` & Settings `'chill'`, đối xứng `vi/en.json` | XSS-safe DOM, nút `>= 48×48px`, 100% đối xứng VI/EN | **PASS** (đã nâng `.seg-btn` lên `48×48px` & hiển thị `fav_hint` trong Dex) |
| **TC-S8-05** | AC-S8-05 | Playwright E2E Desktop `1280×720` & Mobile `390×844`: Kết bạn + Thanh Tẩy + Reload giữ nguyên | E2E Pass, ảnh thị giác sạch đẹp, `0` console error | **PASS** (`slice8-befriend-purify.spec.ts`: `2/2` pass; full E2E `17/17` pass) |

---

## Tổng kết Kiểm chứng Độc lập (2026-12-15)
- `npm run typecheck`: **PASS** (`0` lỗi).
- `npm test`: **PASS** (`26/26` test files, `122/122` tests, gồm `tests/unit/qa-slice8-edge-cases.spec.ts` `7/7` tests).
- `npm run build`: **PASS** (`tsc --noEmit && vite build`).
- `npm run test:e2e`: **PASS** (`17/17` tests — cả Desktop `1280×720` và Mobile `390×844` với `0` console/page error).
- `spdd-reviewer`: **0 BLOCKER / 0 HIGH** (4 MEDIUM & 4 LOW trọng yếu đã được sửa và kiểm chứng lại).
- **Ca kiểm tay (Manual trên thiết bị thật):** Trải nghiệm cảm giác chạm & âm thanh Web Audio (`sfx_qblock_ding`, `sfx_capture_success`, `sfx_level_up`) khi Quan sát / Cho ăn / Thanh Tẩy ở chế độ `'chill'` trên điện thoại thật.
