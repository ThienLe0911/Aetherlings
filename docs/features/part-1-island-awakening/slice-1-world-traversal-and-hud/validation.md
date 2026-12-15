# Kiểm chứng & Báo Cáo QC Độc Lập (Validation) — Lát 1: `slice-1-world-traversal-and-hud`

- **Spec đối chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-1-world-traversal-and-hud/spec.md) · [Spec mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **Tasks đối chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-1-world-traversal-and-hud/tasks.md)
- **Framework kiểm thử (theo [AGENTS.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/AGENTS.md)):** `Vitest` (unit / integration) + `Playwright` (E2E Chromium Desktop & Mobile Touch).
- **Ngày chạy `/validate` độc lập:** `2026-12-14` (bởi 2 subagent độc lập không kế thừa hội thoại: `spdd-reviewer` chỉ đọc & `spdd-qa` chỉ kiểm/bổ sung `tests/**`).

---

## 1. Tổng hợp Kết quả Theo Phương thức Kiểm chứng

| Phần / Nhóm Ca | Cách kiểm & Lệnh thực thi | Kết quả |
|---|---|---|
| **Typecheck & Build tĩnh** | `npm run typecheck` (`tsc --noEmit`) & `npm run build` | **Đạt** (`0` lỗi, `0` cảnh báo) |
| **Unit / Integration (Node/Vitest — Dev)** | `npm test` (`tests/unit/{data-i18n,camera-transition,overworld-physics,interaction-qblock,input-audio,session-integration}.spec.ts`) | **16/16 đạt** |
| **Unit Biên & Ca Sai Bổ Sung (Node/Vitest — QA độc lập)** | `npm test` (`tests/unit/qa-edge-cases.spec.ts` — `TC-QA-S1-01`..`07`) | **7/7 đạt** *(Tổng Vitest: **23/23 đạt** trong `625ms`)* |
| **E2E Trình duyệt Thật (Playwright Chromium)** | `npm run test:e2e` (`tests/e2e/slice1-overworld.spec.ts` trên Desktop `1280×720` & Mobile Touch `390×844` / `844×390`) | **3/3 đạt** (`9.5s`, `0` lỗi console/pageerror) |
| **Kiểm tay trên Thiết bị Thật (`TC-S1-17`)** | Mở dev server qua LAN trên điện thoại thật (Safari iOS / Chrome Android) | **Chưa chạy** *(chờ Owner kiểm tay — không tự đánh dấu đạt)* |

---

## 2. Đánh giá Đạt / Không Đạt Từng Tiêu chí Chấp nhận (`AC-01` → `AC-07`)

| AC | Kết luận | Đối chiếu của `reviewer` (`file:dòng`) & `qa` |
|---|---|---|
| **AC-01** *(Khởi động, Iris ≤ 800ms, HD-Pixel `480×270`)* | **ĐẠT** | `titleScreen.ts:14-68`, `gameSession.ts:110-120` (Iris `620ms`), `renderer.ts:82,97` (`imageSmoothingEnabled = false`), `camera.ts:42-63` (`Math.round` + kẹp biên). Phủ bởi `TC-S1-01..04`, `TC-S1-14`, `TC-QA-S1-01`. |
| **AC-02** *(Đi bộ chuẩn hóa, Dash `×1.55`, trượt góc `4px`)* | **ĐẠT** | `overworldSim.ts:30,166-204`, `collision.ts:5,84-123`, `particles.ts:63-74`. Phủ bởi `TC-S1-05`, `TC-S1-06`, `TC-S1-14`, `TC-QA-S1-02`. |
| **AC-03** *(Nhảy trục Z, bóng co giãn, vượt bậc đá & khe suối)* | **ĐẠT** *(kèm khuyến nghị `HIGH-01`)* | `collision.ts:12-16,129-171`, `overworldSim.ts:89-91,136-162`, `renderer.ts:288-295`. Phủ bởi `TC-S1-07`, `TC-S1-08`, `TC-S1-14`, `TC-QA-S1-03`. *(Xem `HIGH-01` về khóa chiều nhảy ngược của gờ đá một chiều).* |
| **AC-04** *(Húc Khối Bí Ẩn `?` nhận thưởng 1 lần)* | **ĐẠT** | `overworldSim.ts:216-248`, `gameSession.ts:159-170`, `renderer.ts:144-168`. Phủ bởi `TC-S1-09`, `TC-S1-14`, `TC-S1-16`, `TC-QA-S1-04`. |
| **AC-05** *(Hộp thoại NPC khóa di chuyển & Chặn cổng Đông)* | **ĐẠT** *(lệch nhẹ chi tiết `FR-05` ở `MEDIUM-01`)* | `overworldSim.ts:114-133,290-321`, `dialogueBox.ts:24-62`. Phủ bởi `TC-S1-10`, `TC-S1-15`, `TC-QA-S1-05`. |
| **AC-06** *(Đổi Song ngữ VI ↔ EN tức thì & WebAudio an toàn)* | **ĐẠT** | `i18n.ts:23-66`, `gameSession.ts:65-79`, `audio.ts:45-120`, `settingsModal.ts:21-125`. Phủ bởi `TC-S1-01`, `TC-S1-11`, `TC-S1-12`, `TC-S1-15`, `TC-QA-S1-06`. |
| **AC-07** *(Virtual D-Pad & Nút cảm ứng Mobile `≥ 48px`)* | **ĐẠT** | `virtualPad.ts:16-169`, `input.ts:78-112`, `main.css:445-527` (`60×60px`, `touch-action: none`). Phủ bởi `TC-S1-13`, `TC-S1-16`, `TC-QA-S1-07`. |

---

## 3. Bảng Chi tiết Toàn Bộ 24 Ca Kiểm Thử (17 Ca Gốc + 7 Ca QA Độc Lập)

| Mã ca | AC | Loại | File Test | Nội dung kiểm chứng | Kết quả `/validate` |
|---|---|---|---|---|---|
| `TC-S1-01` | `AC-01`, `AC-06` | `unit` | `tests/unit/data-i18n.spec.ts` | Nạp dữ liệu bản đồ/vật phẩm & đối xứng 100% khóa dịch `vi`/`en`. | **đạt** |
| `TC-S1-02` | `AC-01` | `unit` *(ca sai)* | `tests/unit/data-i18n.spec.ts` | Bắt lỗi layer `collision` sai độ dài & `itemId` không tồn tại. | **đạt** |
| `TC-S1-03` | `AC-01` | `unit` *(ca biên)* | `tests/unit/camera-transition.spec.ts` | Kẹp biên Camera `480×270`, pixel nguyên & chữ ký PNG 4 sprite sheets. | **đạt** |
| `TC-S1-04` | `AC-01` | `unit` *(ca biên)* | `tests/unit/camera-transition.spec.ts` | Trần `dt <= 100ms` khi treo tab & Iris hoàn tất `<= 800ms`. | **đạt** |
| `TC-S1-05` | `AC-02` | `unit` | `tests/unit/overworld-physics.spec.ts` | Chuẩn hóa đi chéo & Dash `1.55x` kèm `dash_dust`. | **đạt** |
| `TC-S1-06` | `AC-02` | `unit` *(ca biên/sai)* | `tests/unit/overworld-physics.spec.ts` | Chặn đâm thẳng tường & trượt góc tường `<= 4px`. | **đạt** |
| `TC-S1-07` | `AC-03` | `unit` | `tests/unit/overworld-physics.spec.ts` | Chặn gờ đá/khe suối ở `z = 0`, nhảy `z > 0` vượt qua & co bóng đổ. | **đạt** |
| `TC-S1-08` | `AC-03` | `unit` *(ca biên/sai)* | `tests/unit/overworld-physics.spec.ts` | Khóa nhảy kép trên không & đẩy về bờ khi hụt đà giữa `STREAM_GAP`. | **đạt** |
| `TC-S1-09` | `AC-04` | `unit` *(đúng/sai)* | `tests/unit/interaction-qblock.spec.ts` | Húc Khối `?` nhận thưởng đúng 1 lần, lần 2 không cộng trùng. | **đạt** |
| `TC-S1-10` | `AC-05` | `unit` *(đúng/sai)* | `tests/unit/interaction-qblock.spec.ts` | Thoại NPC khóa di chuyển & cổng Đông thiếu cờ đẩy lùi an toàn. | **đạt** |
| `TC-S1-11` | `AC-06` | `integration` | `tests/unit/session-integration.spec.ts` | Đổi `vi -> en -> vi` tức thì, bảo toàn `(x, y)`, xu, túi đồ & Khối `?`. | **đạt** |
| `TC-S1-12` | `AC-06` | `unit` *(ca biên/sai)* | `tests/unit/input-audio.spec.ts` | Kẹp âm lượng `[0..1]`, chặn autoplay trước `unlock()`, chịu lỗi thiếu `AudioContext`. | **đạt** |
| `TC-S1-13` | `AC-07` | `unit` | `tests/unit/input-audio.spec.ts` | Chạm đa điểm 3 ngón độc lập (D-Pad + Dash + Jump) & phím Desktop. | **đạt** |
| `TC-S1-14` | `AC-01`..`04` | `E2E Desktop` | `tests/e2e/slice1-overworld.spec.ts` | Chromium `1280×720`: Iris ≤ 800ms, pixel-perfect, húc Khối `?` & nhảy gờ đá. | **đạt** |
| `TC-S1-15` | `AC-05`, `AC-06` | `E2E Desktop` | `tests/e2e/slice1-overworld.spec.ts` | Thoại Giáo sư Linh, đổi `VI -> EN` trực tiếp trên HUD/NPC, chặn cổng Đông. | **đạt** |
| `TC-S1-16` | `AC-07` | `E2E Mobile` | `tests/e2e/slice1-overworld.spec.ts` | Mobile Touch `390×844` & `844×390`: nút `>= 48px`, kéo D-Pad & chạm Nhảy mở Khối `?`. | **đạt** |
| `TC-QA-S1-01` | `AC-01` | `unit` *(QA biên/sai)* | `tests/unit/qa-edge-cases.spec.ts` | Chặn vượt rìa bản đồ khi nhảy cao `z = 14`; kẹp Camera map nhỏ; bắt trùng `uid` & lệch key dịch. | **đạt** |
| `TC-QA-S1-02` | `AC-02` | `unit` *(QA biên/sai)* | `tests/unit/qa-edge-cases.spec.ts` | Chồng lấp tường `> 4px` không trượt góc; giữ Dash cọ tường không sinh bụi giả. | **đạt** |
| `TC-QA-S1-03` | `AC-03` | `unit` *(QA biên)* | `tests/unit/qa-edge-cases.spec.ts` | Kiểm tra ngưỡng biên `z` của `ledge`/`gap`; rơi giữa hồ `9×9` fallback về `spawn`. | **đạt** |
| `TC-QA-S1-04` | `AC-04` | `unit` *(QA biên/sai)* | `tests/unit/qa-edge-cases.spec.ts` | Đi bộ `z = 0` dưới Khối `?` không mở khối; nhảy giữa 2 Khối `?` sát nhau chỉ mở 1 khối. | **đạt** |
| `TC-QA-S1-05` | `AC-05` | `unit` *(QA biên/sai)* | `tests/unit/qa-edge-cases.spec.ts` | Bỏ qua mảng thoại rỗng; đứng xa không mở nhầm thoại; `Space` khi thoại mở không gây nhảy. | **đạt** |
| `TC-QA-S1-06` | `AC-06` | `unit` *(QA biên/sai)* | `tests/unit/qa-edge-cases.spec.ts` | Chặn locale lạ (`'fr'`, `''`); kẹp `NaN`/`±Infinity` âm lượng; đổi ngôn ngữ giữa câu thoại giữ đúng dòng. | **đạt** |
| `TC-QA-S1-07` | `AC-07` | `unit` *(QA biên/sai)* | `tests/unit/qa-edge-cases.spec.ts` | Nhấn 2 phím ngược hướng triệt tiêu về `0`; chống OS key-repeat `Space`; deadzone D-Pad; `resetAll()`. | **đạt** |
| `TC-S1-17` | `AC-01`, `06`, `07` | `kiểm tay` | — *(Thiết bị thật)* | Kiểm trên Safari iOS / Chrome Android qua mạng LAN Wi-Fi. | **chưa chạy** *(chờ kiểm tay)* |

---

## 4. Phát hiện của `reviewer` & Điểm Còn Mở / Lệch Nhẹ So Với `FR`

- **`BLOCKER` (`0`):** Không có.
- **`HIGH` (`1`):**
  - **`[HIGH-01]` Gờ đá một chiều (`src/domain/collision.ts:12-15`, `starter_village.map.json`):** `isCellPassable` hiện cho phép nhảy qua `LEDGE_SOUTH` / `LEDGE_EAST` theo cả hai chiều khi `z > 0.5` thay vì chỉ thuận chiều (`dy > 0` với `LEDGE_SOUTH`, `dx > 0` với `LEDGE_EAST`). Lưu ý: nếu khóa chiều nhảy ngược trên `LEDGE_EAST` `(27, 20..22)` thì cần đồng thời mở lối đi bộ thoát ở `(27..28, 23)` trên bản đồ `starter_village` để người chơi từ đảo suối `(32, 21)` quay về không bị kẹt.
- **`MEDIUM` (`4`):**
  - **`[MEDIUM-01]` (`src/ui/dialogueBox.ts:57-58` vs `FR-05`):** Hộp thoại hiện hiển thị tức thì trọn câu (bấm 1 lần qua câu tiếp) thay vì hiệu ứng chạy chữ typewriter 2 nhịp bấm.
  - **`[MEDIUM-02]` (`src/domain/overworldSim.ts:124-140`, `gameSession.ts:131` vs `FR-07`):** Phím `Space` khi chưa mở thoại đang ưu tiên Nhảy thay vì mở thoại khi đứng sát đối diện NPC/biển báo; phím `Esc` chưa đóng bảng Cài đặt khi đang ở Màn hình Tiêu đề.
  - **`[MEDIUM-03]` (`src/domain/gameSession.ts:1-5`):** `gameSession.ts` đặt trong `src/domain/` nhưng điều phối các module `src/engine/*` — nên chuyển sang `src/app/` để giữ `src/domain/` tinh khiết tuyệt đối.
  - **`[MEDIUM-04]` (`src/engine/renderer.ts:139-223,304-326`, `src/main.ts:74`):** `renderer.render()` truyền cứng `dt = 1/60` theo nhịp `requestAnimationFrame` (trên màn 120Hz hoạt ảnh nước/hoa chạy nhanh gấp đôi) và còn tạo closure trong `drawList` / `RadialGradient` mỗi frame.
- **`LOW` (`5`):**
  - `[LOW-01]` Thẻ tên khu vực trên HUD giữ cố định thay vì trượt ẩn sau vài giây (`hud.ts:23-29`).
  - `[LOW-02]` Trượt góc tường `corner-sliding` mới kích hoạt khi trục vuông góc `=== 0` (`collision.ts:84,107`) và đồng bộ `this.settings.locale = this.i18n.getLocale()` (`gameSession.ts:66`).
  - `[LOW-03]` Tầm tương tác `≤ 19px` mở được thoại kể cả khi quay lưng & `checkPortals` chưa có nhánh đẩy lùi trục Y cho cổng Bắc/Nam ở các lát sau (`overworldSim.ts:263,308`).
  - `[LOW-04]` `WorldRenderer` dùng hằng số frame thay vì đọc động `atlas.json` & `.hud-settings-btn` cao `38px` (`renderer.ts:54`, `main.css:272`).
  - `[LOW-05]` Đồng bộ `scenarioTriggerId` cho NPC khi triển khai Scenario Engine ở Lát 4 & giới hạn `__AETHERLINGS_DEBUG__` khi cần (`types.ts:104`, `main.ts:85`).

---

## 5. Kịch bản Bàn giao QC Kiểm Tay (`TC-S1-17`)

- **Điều kiện tiên quyết:** Máy tính và điện thoại thật (iPhone Safari hoặc Android Chrome) kết nối cùng mạng Wi-Fi nội bộ.
- **Bước thao tác:**
  1. Trên máy tính, mở Terminal chạy: `npm --prefix /Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings run dev` và lấy địa chỉ `Network: http://<IP-LAN>:5173/`.
  2. Mở địa chỉ trên bằng trình duyệt điện thoại ở cả tư thế **Dọc** và **Ngang**.
  3. Chạm **Bắt Đầu Hành Trình** → kiểm tra chuyển cảnh vòng tròn Iris mượt vào *Làng Khởi Nguyên* và tiếng nhạc nền ấm áp phát ra ngay sau cú chạm.
  4. Dùng ngón cái trái xoay Virtual D-Pad di chuyển quanh làng, đồng thời ngón cái phải giữ nút **LƯỚT** (màu lam) và bấm **NHẢY** (màu vàng) vượt qua gờ đá ở Sân Tập góc Đông Nam, nhảy qua khe suối 1 ô sang đảo nhỏ và nhảy chạm 3 **Đá Cổ Ngữ / Quả Tinh Linh**.
  5. Đứng cạnh Giáo sư Linh bấm **NÓI** (màu lục), xác nhận chữ chạy mượt và bấm 2 nhịp, sau đó mở **⚙ Cài đặt** chuyển sang **English** và kéo thử thanh âm lượng.
- **Kết quả mong đợi:** Hình ảnh thiên nhiên HD-2D sắc nét trên màn Retina/OLED (cỏ cây đung đưa, dạt ra khi bước qua, suối trong thấy sỏi); trang web không bị cuộn hay zoom khi vuốt nhanh 2 ngón; âm thanh gió/suối & nhạc nền chill mở mượt không lỗi; đổi VI ↔ EN áp dụng tức thì.

---

## 6. Bảng Ca Kiểm Thử & Kết Quả Tự Kiểm Bổ Sung cho `CHG-01` (`2026-12-15`)

*(Phủ ca đúng, ca sai, ca biên cho phong cách Cozy Illustrated HD-2D Nature `AC-08`, sửa lỗi `/validate` `AC-09`, `HIGH-01`, `MEDIUM-01..04`)*.

| Mã ca | AC / Phát hiện | Loại | File Test | Input / Điều kiện | Kết quả mong đợi | Tự kiểm (`/implement`) |
|---|---|---|---|---|---|---|
| `TC-CHG1-01` | `AC-09` (`HIGH-01`) | `unit` *(đúng & sai)* | `tests/unit/chg1-hd-nature.spec.ts` | Nhảy thuận chiều qua `LEDGE_SOUTH` (`dy > 0`) & `LEDGE_EAST` (`dx > 0`), sau đó thử nhảy ngược chiều kể cả khi `z > 0`. | Thuận chiều vượt qua an toàn; ngược chiều bị chặn đứng kể cả khi đang lơ lửng. | **đạt** |
| `TC-CHG1-02` | `AC-09` (`HIGH-01`) | `integration` *(anti-soft-lock)* | `tests/unit/chg1-hd-nature.spec.ts` | Từ đảo suối `(30, 21)`, nhảy qua `STREAM_GAP` `(29, 21)` về bờ Tây `(28, 21)` rồi đi bộ thoát qua `(28, 23) → (27, 23)`. | Thoát về quảng trường/sân tập thành công, không bị kẹt bởi `LEDGE_EAST` hay nước. | **đạt** |
| `TC-CHG1-03` | `AC-09` (`MEDIUM-01`) | `unit` *(đúng & biên)* | `tests/unit/chg1-hd-nature.spec.ts` | Mở thoại `40` ký tự chạy chữ (`0.1s` mới hiện `4` ký tự): bấm lần 1, bấm lần 2, và kiểm ca biên `0` ký tự. | Bấm lần 1 hiện đủ 100% câu 1; bấm lần 2 qua câu 2; câu `0` ký tự không bị kẹt. | **đạt** |
| `TC-CHG1-04` | `AC-09` (`MEDIUM-02`, `MEDIUM-03`) | `unit` & `static` | `tests/unit/chg1-hd-nature.spec.ts` | Bấm `Space` đối diện Giáo sư Linh (`z = 0`); bấm `Esc` đóng Settings trên Title Screen; quét tĩnh `src/domain/**`. | `Space` mở thoại (không nhảy); `Esc` đóng Settings trên Title Screen; `src/domain/` không import `../engine/`. | **đạt** |
| `TC-CHG1-05` | `AC-08` (`MEDIUM-04`) | `unit` *(đúng & biên)* | `tests/unit/chg1-hd-nature.spec.ts` | Chạy `WindField` 1s ở `60Hz` vs `120Hz`; kiểm tra uốn dạt cỏ quanh nhân vật đứng gần (`8px`) và đàn hồi khi rời xa; kiểm `clampRenderDeltaSeconds`. | Sai lệch pha `60Hz vs 120Hz < 0.001`; cỏ dạt rõ khi gần & phục hồi khi xa; delta kẹp `<= 0.05s`. | **đạt** |
| `TC-CHG1-06` | `AC-06` (`CHG-01`) | `unit` *(biên/sai)* | `tests/unit/chg1-hd-nature.spec.ts` | `AudioEngine` chế độ thiên nhiên gió/suối + Kalimba với âm lượng `NaN`, `-0.2`, `1.4` trong headless Node. | Kẹp `[0..1]`, không tự phát trước `unlock()`, không văng lỗi thiếu `AudioContext`. | **đạt** |
| `TC-CHG1-07` | `AC-08` (`AC-01`, `AC-04`) | `unit` | `tests/unit/chg1-hd-nature.spec.ts` | Kiểm `atlas.json` (`Aether Botanical HD-2D`) + 4 PNG và kích hoạt Đá Cổ Ngữ (`village_qblock_courtyard`) 1 lần. | PNG/atlas hợp lệ; Đá Cổ Ngữ thưởng `+50 Xu` & `+3 Ngọc Aether`, toast hiển thị `Đá Cổ Ngữ`. | **đạt** |
| `TC-CHG1-08` | `AC-08`, `AC-09` | `E2E Desktop & Mobile` | `tests/e2e/slice1-overworld.spec.ts` | Playwright `1280×720` + Mobile `390×844`/`844×390`: `canvasWidth >= 1280`, `imageSmoothingEnabled === true`, `Esc` Title, `Space` thoại 2 nhịp, gờ 1 chiều, thoát đảo suối. | 3/3 E2E tests pass 100%, `0` lỗi console/pageerror; xuất 5 ảnh HD-2D Nature sắc nét. | **đạt** |

### Nhật ký Chạy Lệnh Đợt 2 (`CHG-01` — `2026-12-15`)
1. `npm run sprites` → Sinh lại 4 PNG theo *Aether Botanical HD-2D* + `atlas.json`.
2. `npm run typecheck` (`tsc --noEmit`) → **0 lỗi, 0 cảnh báo**.
3. `npm test` (`vitest run`) → **8/8 test files passed, 30/30 tests passed** (`677ms`).
4. `npm run build` (`tsc --noEmit && vite build`) → **Thành công** (`dist/` JS `25.01 kB` gzip, CSS `2.43 kB` gzip).
5. `npm run test:e2e` (`playwright test`) → **3/3 E2E suites passed** (`20.4s`, `0` console/page errors).
- **So sánh với nền:** Lỗi cũ `0` · Lỗi mới `0`. Ca `TC-S1-17` (`kiểm tay`) giữ nguyên **chưa chạy**.
