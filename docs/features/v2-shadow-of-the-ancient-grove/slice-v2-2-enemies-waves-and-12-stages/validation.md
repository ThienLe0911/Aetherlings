# Validation — Lát V2-2: 4 Loài Quái AI & 12 Ải Chiến Dịch

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V2-2-01 | AC-1 | Đọc toàn bộ `STAGES` | Đủ 12 ải `1-1`..`4-3`, 4 chương, 4 biome, 4 ải Boss | Unit | PASS |
| TC-V2-2-02 | AC-2 | Khởi tạo 4 archetype quái và chạy AI | `golem` và `weaver` có `shield > 0`; quái tiếp cận và bật telegraph windup đúng tầm | Unit | PASS |
| TC-V2-2-03 | AC-3 | Hạ hết đợt 1, đợt 2 rồi bước vào cổng | Sinh đợt tiếp, bật `portalActive`, vào cổng chuyển `stage_clear` và cộng `essenceReward` | Unit | PASS |
