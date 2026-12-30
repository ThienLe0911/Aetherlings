# Validation — Lát 4 (V7.5): Thánh Địa Cội Nguồn & Boss Cuối 3 Pha

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-S4-01 | AC-1 | Khởi tạo `buildRegionBlueprint('elderwood_sanctum')` | 2 Đền, 3 Ấn, 3 Bia cuối, liên thông `skyroot_spire` ↔ `elderwood_sanctum` | Unit | PASS (`v7-slice4-sanctum-finale.spec.ts`) |
| TC-S4-02 | AC-2 | Đánh `boss_elder_shade` qua `66%` và `33%` HP | Chuyển `PHA I → PHA II → PHA III`, Pha III bắn 5 tia tỏa quạt | Unit/E2E | PASS (`v7_s4_final_boss_p3.png`) |
| TC-S4-03 | AC-3 | Hạ Boss Cuối & đi vào `portal_c5_to_part2` | `+300` Tinh Hoa, `part1Completed === true`, phát `part1_victory`, persist qua reload | Unit/E2E | PASS (`v7_s4_part1_victory.png`) |
| TC-S4-04 | AC-4 | `setRegionMood('elderwood_sanctum')`, `boss_phase3`, `part1_victory` | Không throw headless; theme Nhật Thực & `PHA III` rõ nét | Unit/Visual | PASS (`v7_s4_sanctum_minimap.png`) |
