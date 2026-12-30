# Validation — Lát 1: Khóa 2 Dạng + Save/Load v2 + Đền Trăng + Mảnh Linh Hồn & Modal

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-S1-01 | AC-1 | Kiểm tra DOM & filesystem | `v4-form-moonlit`, `v4-form-knight` tồn tại; `v4-form-fox` count === 0; `hero_phoenix_moonlit.glb` đã xóa | Unit/E2E | PASS |
| TC-S1-02 | AC-2 | `deserializeSave('{bad')`, `purchaseUpgrade` khi đủ/thiếu Tinh Hoa, `computeCompletionPercent` | Fallback an toàn không throw; trừ đúng chi phí & tăng cấp; từ chối khi thiếu | Unit | PASS (`v7-save-and-progression.spec.ts`) |
| TC-S1-03 | AC-3 | Đi tới `sanctuary_brook` khi HP thấp; chạm `shard_c1_hollow`; hạ Sói | Hồi đầy HP + `sanctuary_rest`; tăng mảnh + bonus; rơi `+15`/`+35` Tinh Hoa | Unit | PASS (`v7-save-and-progression.spec.ts`) |
| TC-S1-04 | AC-4 | Mở modal `[Tab]`, mua `Sinh Lực`, reload trang | Modal hiển thị 5 vùng/4 nâng cấp; sau reload giữ nguyên cấp nâng cấp & Tinh Hoa (`80 - 30 = 50`) | E2E | PASS (`v4-ori-exploration.spec.ts`) |
| TC-S1-05 | AC-5 | Chụp `v4_wide_exploration.png`, `v7_world_map_modal.png`, `v7_upgrades_modal.png`, `v4_form_c_knight.png`, `v4_mobile_landscape.png` | `0` tràn lề mobile `844×390`, `0` lỗi console/WebGL, modal rõ nét | E2E/Visual | PASS (đã tinh chỉnh vị trí `sanctuary_brook` & `shard_c1_hollow`) |

## Tinh chỉnh V7.1 — Game-Feel Nhảy Mượt & Camera Chống Chóng Mặt (2026-12-29)
- **Vật lý nhảy 3 vùng (*Ori / Hollow Knight*):**
  - `jumpVel`: `17.8` (Nguyệt Linh) / `17.2` (Hộ Vệ Rừng), `doubleJumpVel`: `16.0` / `15.2`, `accel`: `22.0` đất / `15.0` không trung (giảm trượt băng).
  - Trọng lực 3 vùng + **nhấn nhanh nhảy thấp (`jumpCut = 104.0`)**, bật lên `48.0`, đỉnh `32.0`, **rơi đầm dứt khoát `76.0`**, trần rơi `-24.0` (chống cảm giác lơ lửng).
- **Camera chống chóng mặt (`oriWorldRenderer.ts`):**
  - Bỏ cú quất camera `±3.5m` tức thì khi quay đầu → đổi sang **`camLookAhead` mượt theo vận tốc `vx`** (`±1.45m`).
  - Thêm **vùng chết dọc (`camAnchorY`)**: đứng yên theo chiều dọc khi nhảy thường (`[-1.5m, +3.4m]`), chỉ dịch nhẹ khi leo cao hoặc rơi sâu.
  - Giảm parallax dọc nền sau (`0.35 → 0.14`) và giảm rung màn hình (`×0.65`).
- **Animation nhảy / rơi / tiếp đất (`glbCharacterRigs.ts`):**
  - Bỏ đạp chân `Run` chậm giữa không trung → dùng `Kick` (`0.55x`) lúc vọt lên, `Idle` chuẩn bị tiếp đất lúc rơi và spring co giãn **elastic squash-and-stretch** lúc cất cánh `(0.90, 1.15)` / chạm đất `(1.16, 0.82)`.
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `37/37` (**`197/197 PASS`** gồm unit test short-hop vs full-hold & terminal velocity `-24.0`), `npm run build` (`856ms`), Playwright E2E `2/2 PASS` (`34.4s`, `0` lỗi console/WebGL).

## Tinh chỉnh V7.2 — Vệt Chém 1:1 Hiển Thị Rõ Khoảng Cách Đòn Đánh (2026-12-29)
- **Căn chuẩn hitbox khớp 1:1 với vệt năng lượng:** `attack1: 3.1m`, `attack2: 3.4m`, `attack3: 4.0m`, `skill1: 4.6m`; thu biên chạm Sói `1.2 → 0.65 × scale` (hết đánh trúng khoảng không ngoài vệt chém).
- **Vệt chém lưỡi liềm & Sóng ánh trăng 360° (`oriWorldRenderer.ts`):**
  - `createSlashArcTexture()` (viền trắng sắc nét chỉ rõ biên tầm đánh ngoài cùng, phong cách *Hollow Knight / Ori*).
  - `attack1` chém ngang, `attack2` móc ngược hướng lên (`+0.24 rad`), `attack3` chém kết liễu ánh vàng lớn, `skill1` Nguyệt Linh tạo **vòng sóng 360° bán kính đúng `4.6m`**, `skill1` Hộ Vệ Rừng phóng **sóng lưỡi liềm vàng-ngọc `4.6m`**.
  - **Dấu kim cương báo tầm (`rangePip`)** trên thanh máu Sói sáng lên ngay khi lọt đúng tầm đòn `attack1`.
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `37/37` (`197/197 PASS`), `npm run build` (`841ms`), Playwright E2E `2/2 PASS` (`33.4s`, `0` lỗi console/WebGL), soi trực quan `v7_attack_reach_proof.png` & `v4_form_c_knight.png`.

## Tinh chỉnh V7.2.1 — Sửa triệt để lỗi quay ngược sang trái khi nhảy sang phải (2026-12-30)
- **Nguyên nhân gốc rễ:**
  1. Clip `Kick` trong `hero_kai_moonlit.glb` / `hero_kai_verdant.glb` là đòn đá xoay 360° (`mixamorig:Hips` yaw xoay tới `-64.5° / -176.7°` — quay ngược sang trái). Trước đây `isJumpAct` (`jump`/`double_jump`) và `attack2`/`attack3`/`skill1` dùng clip `Kick`.
  2. Điều kiện `wallSlideDir` trong `src/v4/domain/explorationSim.ts` kích hoạt quá sớm (`h.vy < 3.5` + hút tự động `<= cw.width * 0.5 + 0.35`) và ép `h.facing = (-pushDir)`, khiến nhảy sang phải gần trụ cây leo đầu màn `cw_w1` (`x = -31.0`) bị lật mặt sang trái.
- **Cách khắc phục:**
  - `src/v4/engine/glbCharacterRigs.ts`: Loại bỏ clip xoay ngược `Kick`. Dùng `Run` (`Hips yaw` khóa `+90.4°..+96.4°`, giữ tư thế sải chân bật nhảy `time = 0.22`, `speedMult = 0.08`) cho `jump`/`double_jump`; `Run` (`0.05`) cho `fall`; `Walk` (`0.15`) cho `wall_slide`; `Punch` (`Hips yaw` luôn dương `+23.6°..+85.6°`, `forceRestart` khi đổi đòn combo) cho `attack1..3`/`skill1`. Tăng độ nhạy xoay hướng `yawAlpha` (`16 → 24`).
  - `src/v4/domain/explorationSim.ts`: Chỉ kích hoạt `wall_slide` khi đang **rơi xuống (`h.vy < -0.5`) VÀ chủ động đẩy vào thân cây (`Math.sign(moveDir) === pushDir`)**; giữ `h.facing = pushDir` khi bám tường và chỉ lật `h.facing = kickDir` lúc bật `wall_jump`.
- Kiểm chứng: `typecheck` 0 lỗi, `npm test` `37/37` (**`198/198 PASS`**, gồm unit test hồi quy nhảy sang phải qua `cw_w1`), `npm run build` (`1.01s`), Playwright E2E `2/2 PASS` (`39.3s`, `0` lỗi console/WebGL), soi trực quan `v7_jump_right_proof.png`, `v7_jump_left_proof.png`, `v7_attack_reach_proof.png`, `v4_form_c_knight.png`.
