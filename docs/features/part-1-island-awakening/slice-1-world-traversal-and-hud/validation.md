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

---

## 7. Bảng Ca Kiểm Thử Đề Xuất cho `CHG-02` (`2026-12-15`)

*(Phủ ca đúng, ca sai, ca biên cho phong cách Modern Crisp Pixel Art × Stardew Valley + HD Warm Lighting `AC-10`, props & Tinh Linh dạo quanh an toàn không soft-lock `AC-11`)*.

| Mã ca | AC liên quan | Loại | File Test | Input / Điều kiện | Kết quả mong đợi | Tự kiểm (`/implement`) |
|---|---|---|---|---|---|---|
| `TC-CHG2-01` | `AC-10` | `unit` | `tests/unit/chg2-pixel-stardew.spec.ts` | Đọc `public/assets/sprites/atlas.json` và header/kích thước 4 file PNG sau khi chạy `generate-sprites`. | `paletteName === "Aether Verdant Pixel Cozy"`; đủ 4 PNG hợp lệ; atlas khai báo đầy đủ region autotile bờ nước 3D, thảm cỏ, rừng thông & cây mùa thu, nhà Stardew, campfire/brazier (4 frame), props, nhân vật `16×24` & 2 loài Tinh Linh. | **đạt** |
| `TC-CHG2-02` | `AC-11` | `unit` *(đúng & sai)* | `tests/unit/chg2-pixel-stardew.spec.ts` | Nạp `starter_village.map.json` thật; sau đó truyền bản đồ giả có `decorProp` vượt biên `(99, 99)` hoặc `ambientCritter` mang `species` không hợp lệ vào `dataLoader`. | Bản đồ thật nạp thành công với đầy đủ `decorProps` & `ambientCritters`; dữ liệu sai tọa độ/loại bị từ chối bằng thông báo lỗi rõ ràng. | **đạt** |
| `TC-CHG2-03` | `AC-11` | `unit` *(đúng & biên)* | `tests/unit/chg2-pixel-stardew.spec.ts` | Chạy `simulateAmbientCritters` trong `10s` ở 60Hz và 120Hz; kiểm tra vị trí từng Tinh Linh với lưới `collision` & vùng lối thoát `(27..28, 23)`; quét tĩnh `src/domain/**`. | Mọi Tinh Linh chỉ đứng/nhún trên ô đi được trong bán kính hợp lệ, không bước xuống nước/cổng, không chặn lối thoát đảo suối `(27..28, 23)` hay Đá Cổ Ngữ; `src/domain/` vẫn không import `../engine/`. | **đạt** |
| `TC-CHG2-04` | `AC-10` | `unit` *(đúng & biên)* | `tests/unit/chg2-pixel-stardew.spec.ts` | Khởi tạo `WorldRenderer` / cấu hình Dual-Layer telemetry trong môi trường headless; đọc `pixelBufferWidth`, `pixelBufferHeight`, `pixelSmoothing`, `lightingPassSmoothing`, và nguồn sáng ấm active. | `pixelBufferWidth === 480`, `pixelBufferHeight === 270`, `pixelSmoothing === false`, `lightingPassSmoothing === true`, danh sách nguồn sáng gồm campfire + braziers + Relic Stones chưa mở; tái sử dụng pool Zero-GC. | **đạt** |
| `TC-CHG2-05` | `AC-10` | `unit` *(đúng & biên)* | `tests/unit/chg2-pixel-stardew.spec.ts` | Kiểm tra `WindField` (cỏ pixel dạt quanh chân nhân vật ở `60Hz` vs `120Hz`) và đối chiếu 100% key song ngữ giữa `vi.json` & `en.json` cho giao diện Stardew. | Sai lệch pha gió `60Hz vs 120Hz < 0.001`; cỏ pixel dạt và đàn hồi đúng; `vi.json` & `en.json` khớp 100% khóa dịch không rỗng. | **đạt** |
| `TC-CHG2-06` | `AC-10`, `AC-11` | `E2E Desktop & Mobile` | `tests/e2e/slice1-overworld.spec.ts` | Playwright trên Desktop `1280×720` và Mobile Touch `390×844` / `844×390`: kiểm tra telemetry Dual-Layer, UI khung gỗ/giấy da không đè canvas, nhảy húc Đá Cổ Ngữ, thoại 2 nhịp `Space`/`Esc`, gờ 1 chiều & thoát đảo suối `(27..28, 23)`. | Tất cả suite Playwright xanh 100%, `0` console/pageerror, xuất đủ 5 ảnh chụp phong cách Crisp Pixel × Stardew mới để Owner nghiệm thu. | **đạt** |

### Nhật ký Chạy Lệnh Đợt 3 (`CHG-02` — `2026-12-15`)
1. `npm run sprites` → Sinh 4 PNG pixel sắc nét (`Aether Verdant Pixel Cozy`) + `atlas.json`.
2. `npm run typecheck` (`tsc --noEmit`) → **0 lỗi, 0 cảnh báo**.
3. `npm test` (`vitest run`) → **9/9 test files passed, 35/35 tests passed** (`951ms`).
4. `npm run build` (`tsc --noEmit && vite build`) → **Thành công** (`dist/` JS `25.07 kB` gzip, CSS `2.55 kB` gzip).
5. `npm run test:e2e` (`playwright test`) → **3/3 E2E suites passed** (`19.0s`, `0` console/page errors).
- **So sánh với nền:** Lỗi cũ `0` · Lỗi mới `0`. Ca `TC-S1-17` (`kiểm tay`) giữ nguyên **chưa chạy**.

---

## 8. Bảng Ca Kiểm Thử Đề Xuất cho `CHG-03` (`2026-12-15`)

*(Phủ ca đúng, ca sai, ca biên cho nhân vật Chibi-Heroic `32×32` `AC-12` và cơ chế nạp asset ngoài `strip_horizontal_2dir` `AC-13`)*.

| Mã ca | AC liên quan | Loại | File Test | Input / Điều kiện | Kết quả mong đợi | Tự kiểm (`/implement`) |
|---|---|---|---|---|---|---|
| `TC-CHG3-01` | `AC-12` | `unit` | `tests/unit/chg3-tiny-rpg-characters.spec.ts` | Đọc `public/assets/sprites/atlas.json` & kiểm tra kích thước `characters_sheet.png` sau `generate-sprites`. | `hero_walk` và 4 NPC khai báo `w: 32, h: 32`, có đủ cột cho Idle (`>= 4`), Walk 4 hướng (`>= 16`), blink & Jump pose; `meadow_slime` và `bloom_bud` vẫn giữ nguyên vùng pixel riêng không chồng lấn. | **đạt** |
| `TC-CHG3-02` | `AC-13` | `unit` *(đúng & sai)* | `tests/unit/chg3-tiny-rpg-characters.spec.ts` | Gọi `resolveCharacterFrame` với `grid_4dir` (`32×32`, các state `idle`/`walk`/`jump` cả 4 hướng) và `strip_horizontal_2dir` (Tiny RPG `100×100`, 6-frame Idle / 8-frame Walk khi quay trái/phải); truyền cấu hình sai (`frameWidth: 0`, `frameCount: 0`) vào `validateCharactersConfig`. | `grid_4dir` trả tọa độ nguồn không tràn sheet; `strip_horizontal_2dir` trả `flipX: true` khi quay trái và anchor dưới chân chính xác; cấu hình sai bị từ chối rõ ràng; `src/domain/` không import `../engine/`. | **đạt** |
| `TC-CHG3-03` | `AC-12`, `AC-13` | `unit` *(biên)* | `tests/unit/chg3-tiny-rpg-characters.spec.ts` | Đối chiếu mọi `spriteId` trong `starter_village.map.json` với `src/data/characters.config.json`; thử chuyển trạng thái liên tục `idle -> walk -> dash -> jump` với `animTimer` lớn/âm. | 100% `hero` và NPC trên bản đồ đều có định nghĩa trong `characters.config.json`; mọi chỉ số frame sau modulo luôn hợp lệ trong `[0..maxFrame-1]`. | **đạt** |
| `TC-CHG3-04` | `AC-12`, `AC-13` | `E2E Desktop & Mobile` | `tests/e2e/slice1-overworld.spec.ts` | Playwright trên Desktop `1280×720` và Mobile Touch `390×844` / `844×390`: di chuyển, nhảy, thoại NPC, kiểm tra telemetry & xuất 5 ảnh chụp mới + bản phóng 4× bảng nhân vật. | Toàn bộ suite Playwright xanh 100%, `0` console/pageerror, nhân vật `32×32` hiển thị rõ phụ kiện & hoạt ảnh trên màn hình thật. | **đạt** |

### Nhật ký Chạy Lệnh Đợt 4 (`CHG-03` — `2026-12-15`)
1. `npm run sprites` → Sinh `characters_sheet.png` (`704×192`, `32×32` Chibi-Heroic × 22 cột) + `atlas.json`.
2. `npm run typecheck` (`tsc --noEmit`) → **0 lỗi, 0 cảnh báo**.
3. `npm test` (`vitest run`) → **10/10 test files passed, 38/38 tests passed** (`832ms`).
4. `npm run build` (`tsc --noEmit && vite build`) → **Thành công** (`dist/` JS `26.02 kB` gzip, CSS `2.55 kB` gzip).
5. `npm run test:e2e` (`playwright test`) → **3/3 E2E suites passed** (`17.2s`, `0` console/page errors).
- **So sánh với nền:** Lỗi cũ `0` · Lỗi mới `0`. Ca `TC-S1-17` (`kiểm tay`) giữ nguyên **chưa chạy**.

---

## 9. Báo cáo `/validate` Độc Lập Đợt 2 (`CHG-01` + `CHG-02` + `CHG-03` — `2026-12-15`)

- **Ngày chạy `/validate` độc lập:** `2026-12-15` (bởi 2 subagent mới không kế thừa hội thoại: `spdd-reviewer` chỉ đọc & `spdd-qa` chỉ bổ sung/chạy kiểm thử trong `tests/**`).

### 9.1 Tổng hợp Kết quả Thực tế Theo Phương thức Kiểm chứng

| Phần / Nhóm Ca | Cách kiểm & Lệnh thực thi | Kết quả |
|---|---|---|
| **Typecheck & Build tĩnh** | `npm run typecheck` (`tsc --noEmit`) & `npm run build` | **Đạt** (`0` lỗi, `0` cảnh báo) |
| **Unit / Integration (Node/Vitest — Dev + QA cũ)** | `npm test` (10 file gốc `TC-S1-*`, `TC-QA-S1-*`, `TC-CHG1-*`, `TC-CHG2-*`, `TC-CHG3-*`) | **38/38 đạt** |
| **Unit Biên & Ca Sai Bổ Sung (`CHG-02`/`03` — QA độc lập)** | `npm test` (`tests/unit/qa-chg2-chg3-edge-cases.spec.ts` — `TC-QA-CHG-01`..`06`) | **6/6 đạt** *(Tổng Vitest: **11/11 files, 44/44 tests đạt** trong `1.00s`)* |
| **E2E Trình duyệt Thật (Playwright Chromium Sandbox)** | `npm run test:e2e` (`tests/e2e/slice1-overworld.spec.ts` trên Desktop `1280×720` & Mobile Touch `390×844` / `844×390`) | **3/3 đạt** (`17.9s` — test 1 `0` console/pageerror) |
| **Kiểm tay Thiết bị Thật (`TC-S1-17`)** | Mở dev server qua LAN trên Safari iOS / Chrome Android | **Chưa chạy** *(chờ Owner kiểm tay — không tự đánh dấu đạt)* |

### 9.2 Đánh giá Đạt / Không Đạt `AC-08` → `AC-13` *(kèm hồi quy `AC-01`..`AC-07`)*

| AC | Kết luận | Đối chiếu của `reviewer` (`file:dòng`) & `qa` |
|---|---|---|
| **AC-01**..**AC-07** *(Hồi quy Lát 1)* | **Đạt** | Toàn bộ vật lý, nhảy Z, Đá Cổ Ngữ, thoại, song ngữ `VI ↔ EN`, WebAudio, Touch D-Pad giữ nguyên 100%; cập nhật điều kiện smoothing `AC-01` theo `ADR-004`/`AC-10`. |
| **AC-08** *(HD Display, `WindField` thời gian thực & 60Hz/120Hz)* | **Đạt** | `renderer.ts:249-251,673-700`, `windField.ts:1-63`, `loop.ts:1-4,37-75`. Phủ bởi `TC-CHG1-05`, `TC-CHG2-05`. |
| **AC-09** *(Gờ 1 chiều không soft-lock, thoại 2 nhịp, `Space`/`Esc`)* | **Đạt** | `collision.ts:17-20`, `starter_village.map.json:3211-3212`, `dialogueController.ts:40-88`, `gameSession.ts:167-169`. Phủ bởi `TC-CHG1-01..04`, `TC-S1-15`. |
| **AC-10** *(Dual-Layer `480×270` + `1280×720×DPR` HD Lighting & UI Stardew)* | **Đạt** *(lưu ý `MEDIUM-01`)* | `generate-sprites.ts:7-94,1394-1443`, `renderer.ts:65-107,257-279,633-921`, `main.css:99-445`. Phủ bởi `TC-CHG2-01`, `TC-CHG2-04`, `TC-CHG2-05`, `TC-QA-CHG-03`, `TC-QA-CHG-06`. |
| **AC-11** *(Props ấm áp & Tinh Linh dạo quanh không soft-lock)* | **Đạt** *(lưu ý `MEDIUM-02`)* | `starter_village.map.json:4574-4783`, `dataLoader.ts:98-136`, `ambientCritters.ts:47-58,88-191`. Phủ bởi `TC-CHG2-02`, `TC-CHG2-03`, `TC-QA-CHG-01`, `TC-QA-CHG-02`, `TC-QA-CHG-05`. |
| **AC-12** *(Nhân vật Chibi-Heroic `32×32`, Idle/Walk/Blink/Jump)* | **Đạt** | `generate-sprites.ts:892-1228`, `atlas.json:17-20,189-244`, `renderer.ts:1049-1106`. Phủ bởi `TC-CHG3-01`, `TC-CHG3-03`, `TC-CHG3-04`. |
| **AC-13** *(External Loader `strip_horizontal_2dir` & Pure Domain)* | **Đạt Domain; có `HIGH-01` tại Renderer** | `characterSpriteSpec.ts:1-157`, `characters.config.json:1-147`. Phủ bởi `TC-CHG3-02`, `TC-CHG3-03`, `TC-QA-CHG-04`. Xem `HIGH-01` khi ảnh ngoài 404/đang tải. |

### 9.3 Bảng 6 Ca Biên & Sai Bổ Sung bởi QA Độc Lập (`tests/unit/qa-chg2-chg3-edge-cases.spec.ts`)

| Mã ca | AC | Nội dung kiểm chứng | Kết quả `/validate` |
|---|---|---|---|
| `TC-QA-CHG-01` | `AC-11` | Bắt trùng `id` `decorProps` & `ambientCritters`, `wanderRadius <= 0`, `home` trên `WATER`/`SOLID`. | **đạt** |
| `TC-QA-CHG-02` | `AC-11` | `AmbientCritterSystem` an toàn khi `dt <= 0`, spike `dt = 5.0`, và `ambientCritters` rỗng/`undefined`. | **đạt** |
| `TC-QA-CHG-03` | `AC-10` | `collectActiveWarmLights` tôn trọng giới hạn `outPool.length` (`3` & `0`) và thiếu `decorProps`. | **đạt** |
| `TC-QA-CHG-04` | `AC-12`, `AC-13` | `resolveCharacterFrame` với `NaN`/`±Infinity`/`-100`, `defaultFacingRight: false`, `jump` fallback `walk`; `validateCharactersConfig` bắt `idleCols`/`walkCols` rỗng, `frameCount <= 0`, `row < 0`. | **đạt** |
| `TC-QA-CHG-05` | `AC-11` | Kiểm 0 `decorProp` chồng cổng Đông `x >= 38`, lối thoát `(27..28, 23)` hay 3 Đá Cổ Ngữ. | **đạt** |
| `TC-QA-CHG-06` | `AC-10` | `ParticlePool` đầy `180` slot không ném lỗi và `emitFireEmber` tái sử dụng slot sau khi hết `maxLife`. | **đạt** |

### 9.4 Phát hiện của `spdd-reviewer` & Điểm Còn Mở / Lệch Spec

- **`BLOCKER` (`0`):** Không có.
- **`HIGH` (`1`):**
  - **`[HIGH-01]` Fallback sai sheet khi dùng asset ngoài `strip_horizontal_2dir` (`src/engine/renderer.ts:1077-1125`):** Khi ảnh ngoài đang tải hoặc bị 404, `resolveCharacterImage` trả về `this.assets.characters` (`characters_sheet.png` `32×32`), nhưng `drawEntityPixel` vẫn dùng tọa độ `frame.sx/sy/sw/sh` (ví dụ `100×100`) của strip ngoài để cắt lên sheet mặc định, gây vỡ hình tạm thời hoặc khi lỗi đường dẫn.
- **`MEDIUM` (`3`):**
  - **`[MEDIUM-01]` Tạo `RadialGradient` mỗi frame trong `render()` (`src/engine/renderer.ts:860-871`):** `createRadialGradient(...)` được gọi lại mỗi frame cho vignette, cần pre-bake 1 lần để giữ Zero-GC tuyệt đối.
  - **`[MEDIUM-02]` `decorProps` chưa có solid collision (`src/domain/collision.ts:65-72` & `starter_village.map.json:4574-4733`):** 24 `decorProps` hiện cho phép đi xuyên qua (cần chốt với Owner giữ trang trí đi xuyên hay bật collision trừ lửa trại/đá mà không làm kẹt đường).
  - **`[MEDIUM-03]` `validateCharactersConfig` chưa bắt tường minh `mode` lạ & anim phụ (`src/domain/characterSpriteSpec.ts:32-55`):** Nhánh `else` giả định `strip_horizontal_2dir`, cần check tường minh `mode`, `imagePath` rỗng và `jump`/`attack` nếu khai báo.
- **`LOW` (`6`):**
  - `[LOW-01]` Tạo closure `pushEntity` & mảng `winSpots` mỗi frame (`renderer.ts:704-735,896-901`).
  - `[LOW-02]` `'tree'` dùng `sampleGrassBend` thay vì `sampleTreeSway` (`renderer.ts:945`).
  - `[LOW-03]` NPC quay `left`/`right`/`up` khi đứng yên chưa có idle thở riêng (`characterSpriteSpec.ts:112-115`).
  - `[LOW-04]` `.hud-settings-btn` cao `38px` trên HUD (`main.css:300`).
  - `[LOW-05]` `checkPortals` chưa có nhánh đẩy lùi trục Y cho Lát 4+ (`overworldSim.ts:309-315`) & `__AETHERLINGS_DEBUG__` bật luôn (`main.ts:98-137`).
  - `[LOW-06]` Comment cũ `y=120`/`y=136` trong `generate-sprites.ts:1230,1279`, `title.badge` cũ trong `vi.json:4`, và test 2/3 trong `slice1-overworld.spec.ts` chưa gắn console/pageerror listener.
- **Mục lệch / cần đồng bộ tài liệu:**
  - `ADR-004` đã ghi `Status: Accepted` nhưng mục `## Decision` bên dưới vẫn để chú thích trống; `AGENTS.md` và `BR-07` trong Spec mẹ vẫn mô tả `ADR-003` cũ; `AC-01` / `FR-06` (`hud-location-pill` cố định thay vì trượt ẩn) chưa đồng bộ câu chữ sau `ADR-004`.

### 9.5 Kịch bản Kiểm Tay Bổ Sung (`TC-S1-17`) cho Giao diện & Nhân vật Mới
- Ngoài các bước kiểm LAN trên Safari iOS / Chrome Android ở Mục 5, kiểm thêm:
  1. Quan sát rõ **quầng sáng vàng cam ấm** quanh 3 đống lửa trại & 7 chậu đuốc đá phủ lên nền pixel sắc nét (không mờ nhòe chữ/viền `#262335`).
  2. Kiểm tra **5 nhân vật `32×32`** có nhịp thở Idle, Hero đeo ba lô Ngọc Aether, Giáo sư cầm gậy pha lê, Minh đeo ống tên, An đội kính + cuộn bản vẽ, Mai cầm trượng đèn vàng, và **6 Tinh Linh** (Meadow Slime & Bloom Bud) nhún nhảy quanh bãi cỏ không chắn lối đi.

---

## 10. Chốt Lát 1 — `CHG-04` (`2026-12-15`)

| Mã ca | Phát hiện xử lý | Loại | File Test | Kết quả mong đợi | Kết quả cuối |
|---|---|---|---|---|---|
| `TC-CHG4-01` | `MEDIUM-02` *(Va chạm `decorProps`)* | `unit` & `integration` | `tests/unit/chg4-slice1-wrapup.spec.ts` | Người chơi bị chặn khi đi vào lửa trại/chậu đuốc; Tinh Linh không bước vào ô `decorProps`; đường thoát đảo suối `(27..28, 23)` vẫn thông suốt. | **đạt** |
| `TC-CHG4-02` | `HIGH-01` *(Fallback asset ngoài)* | `unit` *(đúng & sai)* | `tests/unit/chg4-slice1-wrapup.spec.ts` | `resolveSafeCharacterRenderFrame` trả `32×32` `characters_sheet.png` khi ảnh ngoài chưa tải/lỗi 404, và trả `100×100` strip ngoài khi ảnh đã sẵn sàng. | **đạt** |
| `TC-CHG4-03` | `MEDIUM-03` *(Validate mode & anim phụ)* | `unit` *(ca sai)* | `tests/unit/chg4-slice1-wrapup.spec.ts` | `validateCharactersConfig` từ chối rõ ràng `mode` lạ, `imagePath` rỗng, `jump`/`attack` có `frameCount <= 0` mà không văng `TypeError`. | **đạt** |
| `TC-CHG4-04` | `MEDIUM-01`, `LOW-01..02` | `static` & `unit` | `tests/unit/chg4-slice1-wrapup.spec.ts` | `renderer.ts` không gọi `createRadialGradient` trong `render()`, pre-bake vignette một lần và dùng `wind.sampleTreeSway` cho cây. | **đạt** |

### Nhật ký Chạy Lệnh Chốt Lát 1 (`CHG-04` — `2026-12-15`)
1. `npm run typecheck` (`tsc --noEmit`) → **0 lỗi, 0 cảnh báo**.
2. `npm test` (`vitest run`) → **12/12 test files passed, 48/48 tests passed** (`841ms`).
3. `npm run build` (`tsc --noEmit && vite build`) → **Thành công** (`dist/` JS `26.30 kB` gzip, CSS `2.55 kB` gzip).
4. `npm run test:e2e` (`playwright test`) → **3/3 E2E suites passed** (`14.9s`, `0` console/page errors trên cả 3 suite).
- **So sánh với nền:** Lỗi cũ `0` · Lỗi mới `0`. Ca `TC-S1-17` (`kiểm tay`) giữ nguyên **chưa chạy**.
