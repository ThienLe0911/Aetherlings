# Kiểm chứng & Ca Kiểm Thử (Validation) — Lát 1: `slice-1-world-traversal-and-hud`

- **Spec đối chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-1-world-traversal-and-hud/spec.md)
- **Tasks đối chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-1-world-traversal-and-hud/tasks.md)
- **Framework kiểm thử (theo [AGENTS.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/AGENTS.md)):** `Vitest` (unit / integration) + `Playwright` (E2E Desktop & Mobile Touch).

---

## 1. Bảng Ca Kiểm Thử & Kết Quả Tự Kiểm (`/implement` — 2026-12-14)

| Mã ca | AC | Loại | File Test | Input / Điều kiện | Kết quả mong đợi | Tự kiểm (`/implement`) |
|---|---|---|---|---|---|---|
| `TC-S1-01` | `AC-01`, `AC-06` | `unit` | `tests/unit/data-i18n.spec.ts` | Nạp `starter_village.map.json`, `map-items.config.json`, `items.config.json` và đối chiếu toàn bộ khóa dịch giữa `vi.json` & `en.json`. | Dữ liệu hợp lệ 100%; kích thước các layer khớp `width * height`; mọi khóa dịch đối xứng ở cả `vi` và `en`. | **đạt** |
| `TC-S1-02` | `AC-01` | `unit` *(ca sai)* | `tests/unit/data-i18n.spec.ts` | Truyền dữ liệu bản đồ bị thiếu layer `collision` hoặc trỏ tới `itemId` không tồn tại vào `validateGameDataBundle()`. | Hàm kiểm tra trả về `valid: false` kèm thông báo rõ trường bị lỗi. | **đạt** |
| `TC-S1-03` | `AC-01` | `unit` *(ca biên)* | `tests/unit/camera-transition.spec.ts` | Đặt nhân vật tại góc biên `(0, 0)` và góc biên tối đa `(640, 448)` rồi tính tọa độ Camera `480×270` + kiểm tra chữ ký file PNG sprites. | Camera kẹp chặt trong `[0 .. mapPx - viewport]`, tọa độ luôn nguyên (`Number.isInteger`); 4 PNG & `atlas.json` hợp lệ. | **đạt** |
| `TC-S1-04` | `AC-01` | `unit` *(ca biên)* | `tests/unit/camera-transition.spec.ts` | Mô phỏng `FixedTimestepAccumulator` khi tab treo `500ms` và chạy `TransitionController` qua `800ms`. | `dt` bị trần ở `100ms` (`≤ 6` bước); chuyển cảnh Iris hoàn tất trong `≤ 800ms`. | **đạt** |
| `TC-S1-05` | `AC-02` | `unit` | `tests/unit/overworld-physics.spec.ts` | Đi thẳng 1s, đi chéo `(1, 1)` và đi giữ `Dash`. | Đi chéo chuẩn hóa bằng tốc độ đi thẳng; giữ `Dash` đạt `1.55x` và sinh hạt bụi chân. | **đạt** |
| `TC-S1-06` | `AC-02` | `unit` *(ca biên & ca sai)* | `tests/unit/overworld-physics.spec.ts` | Đâm thẳng vào tường so với đi sượt mép góc tường lệch `≤ 4px`. | Đâm thẳng bị chặn đứng; đi lệch mép `≤ 4px` tự trượt qua góc tường mượt mà. | **đạt** |
| `TC-S1-07` | `AC-03` | `unit` | `tests/unit/overworld-physics.spec.ts` | Tiến vào `LEDGE_SOUTH` và `STREAM_GAP` 1 ô khi `z === 0` so với khi Nhảy (`z > 0`). | Khi `z === 0` bị chặn; khi Nhảy bay qua thành công và bóng đổ thu nhỏ theo `z`. | **đạt** |
| `TC-S1-08` | `AC-03` | `unit` *(ca sai & ca biên)* | `tests/unit/overworld-physics.spec.ts` | Bấm Nhảy lần 2 khi `z > 0`; và hết đà rơi giữa ô `STREAM_GAP`. | Khóa nhảy kép khi lơ lửng; khi chạm đất trúng ô `gap` tự đẩy an toàn về bờ đất gần nhất. | **đạt** |
| `TC-S1-09` | `AC-04` | `unit` *(ca đúng & ca sai)* | `tests/unit/interaction-qblock.spec.ts` | Nhảy chạm `mystery_block` lần 1, sau đó chạm lại đúng khối đó lần 2. | Lần 1 mở khối, cộng đúng `+3 aether_orb` & `+50 xu`; lần 2 không cộng trùng thưởng. | **đạt** |
| `TC-S1-10` | `AC-05` | `unit` *(ca đúng & ca sai)* | `tests/unit/interaction-qblock.spec.ts` | Mở thoại Giáo sư Linh rồi thử di chuyển; đóng thoại và bước vào cổng Đông chưa có `flag_chosen_starter`. | Khi thoại mở nhân vật đứng yên; chạm cổng Đông hiện lời nhắc và lùi lại trong làng an toàn. | **đạt** |
| `TC-S1-11` | `AC-06` | `integration` | `tests/unit/session-integration.spec.ts` | Mở 1 Khối `?`, đứng tại `(18, 14)`, mở Cài đặt đổi `vi` → `en` → `vi`. | Toàn bộ nhãn đổi ngôn ngữ tức thì; tọa độ `(18, 14)`, xu, túi đồ và trạng thái Khối `?` giữ nguyên 100%. | **đạt** |
| `TC-S1-12` | `AC-06` | `unit` *(ca biên & ca sai)* | `tests/unit/input-audio.spec.ts` | Khởi tạo `AudioEngine` trước tương tác và chỉnh âm lượng `-0.5`, `0`, `1`, `1.5` khi không có `AudioContext`. | Âm lượng kẹp về `[0, 1]`; không tự phát trước `unlock()`; không crash khi thiếu phần cứng âm thanh. | **đạt** |
| `TC-S1-13` | `AC-07` | `unit` | `tests/unit/input-audio.spec.ts` | Chạm đa điểm đồng thời: `pointerId=1` kéo D-Pad, `pointerId=2` giữ `Dash`, `pointerId=3` chạm `Jump`. | Xuất đồng thời `moveX > 0`, `dash = true`, `jumpPressed = true`; nhả riêng từng ngón không ảnh hưởng ngón còn giữ. | **đạt** |
| `TC-S1-14` | `AC-01`..`AC-04` | `integration` *(Playwright Desktop)* | `tests/e2e/slice1-overworld.spec.ts` | Mở Chromium `1280×720`, bấm *Bắt Đầu Hành Trình*, kiểm tra `imageSmoothingEnabled === false`, nhảy húc Khối `?` và nhảy vượt bậc đá phía Nam. | 0 lỗi console; chuyển cảnh Iris ≤ 800ms; mở Khối `?` lên `50 Xu` & `1/3`, nhảy qua bậc đá thành công (`y > 320`). | **đạt** |
| `TC-S1-15` | `AC-05`, `AC-06` | `integration` *(Playwright Desktop)* | `tests/e2e/slice1-overworld.spec.ts` | Mở thoại Giáo sư Linh (VI), thử đi bộ khi thoại mở, đổi sang `English` trong Cài đặt, nói chuyện lại và đi thử ra cổng Đông. | Thoại khóa di chuyển; HUD đổi sang `Origin Village`, NPC đổi sang `Professor Linh` tức thì; cổng Đông chặn an toàn. | **đạt** |
| `TC-S1-16` | `AC-07` | `integration` *(Playwright Mobile)* | `tests/e2e/slice1-overworld.spec.ts` | Mở viewport cảm ứng `390×844` (dọc) & `844×390` (ngang), kiểm tra nút `≥ 48×48px`, `touch-action: none`, kéo D-Pad và bấm Nhảy húc Khối `?`. | Cụm nút cảm ứng hiển thị chuẩn (`60×60px`), không đè nhân vật, điều khiển cảm ứng di chuyển & mở Khối `?` mượt mà. | **đạt** |
| `TC-S1-17` | `AC-01`, `AC-06`, `AC-07` | `kiểm tay` | — *(Thiết bị thật)* | Mở địa chỉ LAN của `npm run dev` trên điện thoại thật (Safari iOS / Chrome Android), chạm bắt đầu, nghe BGM/SFX và thử 2 ngón D-Pad + Nhảy. | Pixel sắc nét trên màn Retina; nhạc mở êm ngay cú chạm đầu; điều khiển 2 ngón không trễ. | **chưa chạy** *(chờ kiểm tay)* |

---

## 2. Nhật ký Chạy Lệnh & Đối chiếu Nền (`/implement` — 2026-12-14)
- **Nền ban đầu (Baseline trước khi code):** Dự án khởi tạo mới (0 test, 0 lỗi sẵn có).
- **Lệnh kiểm chứng đã chạy (sau khi hoàn tất `T-01` → `T-06`):**
  1. `npm run sprites` → Sinh 4 file PNG (`tileset_overworld.png`, `objects_interactive.png`, `characters_sheet.png`, `vfx_and_ui_icons.png`) + `atlas.json` thành công.
  2. `npm run typecheck` (`tsc --noEmit`) → **0 lỗi, 0 cảnh báo**.
  3. `npm test` (`vitest run`) → **6/6 test files passed, 16/16 tests passed** (`656ms`).
  4. `npm run build` (`tsc --noEmit && vite build`) → **Thành công** (`dist/` JS `17.78 kB` gzip, CSS `2.44 kB` gzip).
  5. `npm run test:e2e` (`playwright test`) → **3/3 E2E suites passed** (`9.0s`, 0 console errors).
- **So sánh với nền:** Lỗi cũ: `0` · Lỗi mới: `0`.
