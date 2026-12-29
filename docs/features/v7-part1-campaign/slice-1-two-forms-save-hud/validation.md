# Validation — Lát 1: Khóa 2 Dạng + Save/Load v2 + Đền Trăng + Mảnh Linh Hồn & Modal

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-S1-01 | AC-1 | Kiểm tra DOM & filesystem | `v4-form-moonlit`, `v4-form-knight` tồn tại; `v4-form-fox` count === 0; `hero_phoenix_moonlit.glb` đã xóa | Unit/E2E | PASS |
| TC-S1-02 | AC-2 | `deserializeSave('{bad')`, `purchaseUpgrade` khi đủ/thiếu Tinh Hoa, `computeCompletionPercent` | Fallback an toàn không throw; trừ đúng chi phí & tăng cấp; từ chối khi thiếu | Unit | PASS (`v7-save-and-progression.spec.ts`) |
| TC-S1-03 | AC-3 | Đi tới `sanctuary_brook` khi HP thấp; chạm `shard_c1_hollow`; hạ Sói | Hồi đầy HP + `sanctuary_rest`; tăng mảnh + bonus; rơi `+15`/`+35` Tinh Hoa | Unit | PASS (`v7-save-and-progression.spec.ts`) |
| TC-S1-04 | AC-4 | Mở modal `[Tab]`, mua `Sinh Lực`, reload trang | Modal hiển thị 5 vùng/4 nâng cấp; sau reload giữ nguyên cấp nâng cấp & Tinh Hoa (`80 - 30 = 50`) | E2E | PASS (`v4-ori-exploration.spec.ts`) |
| TC-S1-05 | AC-5 | Chụp `v4_wide_exploration.png`, `v7_world_map_modal.png`, `v7_upgrades_modal.png`, `v4_form_c_knight.png`, `v4_mobile_landscape.png` | `0` tràn lề mobile `844×390`, `0` lỗi console/WebGL, modal rõ nét | E2E/Visual | PASS (đã tinh chỉnh vị trí `sanctuary_brook` & `shard_c1_hollow`) |
