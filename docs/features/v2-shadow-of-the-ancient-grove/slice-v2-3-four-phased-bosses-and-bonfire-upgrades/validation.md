# Validation — Lát V2-3: 4 Boss 2 Giai Đoạn & Lửa Trại Nâng Cấp

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V2-3-01 | AC-1 | Kiểm tra `BOSS_DEFINITIONS` | Đủ 4 Boss, HP và Shield tăng dần theo chương 1→4 | Unit | PASS |
| TC-V2-3-02 | AC-2 | Gây sát thương đưa `stag_lord` xuống `<= 50%` HP | Chuyển `phase = 2`, nhận `shield = phase2Shield`, phát `boss_phase2` đúng 1 lần | Unit | PASS |
| TC-V2-3-03 | AC-3 | Phá hết khiên Boss về `0` | Boss chuyển `aiState = 'stagger'`, phát `shield_break` | Unit | PASS |
| TC-V2-3-04 | AC-4 | Mua nâng cấp khi đủ / thiếu / maxLevel | Đủ thì trừ Tinh Hoa & tăng level/stats; thiếu hoặc max thì trả `ok: false` | Unit | PASS |
