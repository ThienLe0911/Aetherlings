# Validation — Lát V2-4: SaveDataV2, Audio, i18n, Mobile HUD & Controller

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V2-4-01 | AC-1 | Roundtrip export/import `SaveDataV2`, đưa JSON hỏng / version 999 / âm essence | Hợp lệ giữ nguyên toàn bộ field; hỏng trả `ok: false` / fallback mặc định | Unit | PASS |
| TC-V2-4-02 | AC-2 | So sánh tập key của `vi.json` và `en.json` | Đối xứng 100%, không key nào rỗng | Unit | PASS |
| TC-V2-4-03 | AC-3 | Gọi `applyStageClearToSave` cho `1-1` và `4-3` | `1-1` mở `1-2` và cộng essence; `4-3` bật `victory = true` | Unit | PASS |
| TC-V2-4-04 | AC-4 | Kiểm tra UI Desktop/Mobile ở Lát V2-5 | Nút cảm ứng `>= 48×48px`, `scrollWidth <= innerWidth`, không lỗi XSS/console | E2E | PASS |
