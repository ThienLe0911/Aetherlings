# Kiểm chứng & Ca Kiểm Thử (Validation) — Lát 1: `slice-1-world-traversal-and-hud`

- **Spec đối chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-1-world-traversal-and-hud/spec.md)
- **Tasks đối chiếu:** [tasks.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-1-world-traversal-and-hud/tasks.md)
- **Framework kiểm thử (theo [AGENTS.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/AGENTS.md)):** `Vitest` (unit / integration) + `Playwright` (E2E Desktop & Mobile Touch).

---

## 1. Bảng Ca Kiểm Thử (Phủ đủ `AC-01` → `AC-07`, gồm Ca đúng · Ca sai · Ca biên)

| Mã ca | AC | Loại | Input / Điều kiện | Kết quả mong đợi |
|---|---|---|---|---|
| `TC-S1-01` | `AC-01`, `AC-06` | `unit` | Nạp `starter_village.map.json`, `map-items.config.json`, `items.config.json` và đối chiếu toàn bộ khóa dịch giữa `vi.json` & `en.json`. | Dữ liệu hợp lệ 100%; kích thước các layer khớp `width * height`; mọi `nameKey`, `descKey`, `textKey` tồn tại đầy đủ ở cả `vi` và `en` không rỗng. |
| `TC-S1-02` | `AC-01` | `unit` *(ca sai)* | Truyền dữ liệu bản đồ bị thiếu layer `collision` hoặc trỏ tới `itemId` không tồn tại vào `validateGameData()`. | Hàm kiểm tra ném lỗi mô tả rõ trường bị sai thay vì để crash ngầm lúc đang chơi. |
| `TC-S1-03` | `AC-01` | `unit` *(ca biên)* | Đặt nhân vật tại góc biên `(0, 0)` và góc biên tối đa `(mapWidthPx, mapHeightPx)` rồi tính tọa độ Camera `480×270`. | Camera kẹp chặt trong phạm vi `[0 .. mapWidthPx - 480]` và `[0 .. mapHeightPx - 270]`, tọa độ xuất ra luôn là số nguyên (`Number.isInteger === true`). |
| `TC-S1-04` | `AC-01` | `unit` *(ca biên)* | Mô phỏng vòng lặp `FixedTimestepLoop` khi tab bị treo `500ms` rồi quay lại, và chạy `TransitionController` qua `800ms`. | `dt` tích lũy bị trần ở `100ms` (không gây nhảy xuyên tường); hiệu ứng chuyển cảnh hoàn tất đúng trạng thái `idle` trong `≤ 800ms`. |
| `TC-S1-05` | `AC-02` | `unit` | Mô phỏng nhân vật đi thẳng 1 giây ở chế độ thường, đi chéo `(dx=1, dy=1)` và đi giữ `Dash`. | Đi chéo không nhanh hơn đi thẳng (vector chuẩn hóa `length = 1`); quãng đường giữ `Dash` đạt `1.55x` (±0.02) so với đi bộ và phát sinh sự kiện bụi chân. |
| `TC-S1-06` | `AC-02` | `unit` *(ca biên & ca sai)* | Cho nhân vật đi đâm thẳng vào tường (`offset = 8px`) so với đi sượt mép góc tường lệch `≤ 4px`. | Đâm thẳng bị chặn đứng (`x` không xuyên vào ô tường); đi lệch mép `≤ 4px` tự trượt ngang qua góc tường mượt mà. |
| `TC-S1-07` | `AC-03` | `unit` | Cho nhân vật tiến vào ô gờ đá (`ledge`) và khe suối 1 ô (`gap`) khi `z === 0` so với khi bấm Nhảy (`z > ledgeHeight`). | Khi `z === 0` bị chặn lại; khi đang ở pha bay đủ độ cao `z`, nhân vật vượt sang ô đích bên kia thành công và bóng đổ thu nhỏ tỷ lệ nghịch với `z`. |
| `TC-S1-08` | `AC-03` | `unit` *(ca sai & ca biên)* | Bấm nút Nhảy liên tiếp khi đang lơ lửng (`z > 0`); và mô phỏng trường hợp nhân vật hết đà rơi đúng giữa ô `gap` 1 ô. | Lần bấm Nhảy thứ 2 khi `z > 0` bị bỏ qua (không nhảy kép); khi đáp trúng ô `gap`, nhân vật được đưa an toàn về ô đất hợp lệ gần nhất, không bị kẹt cứng. |
| `TC-S1-09` | `AC-04` | `unit` *(ca đúng & ca sai)* | Nhảy chạm dưới/cạnh `mystery_block` chưa mở lần 1, sau đó nhảy chạm lại đúng khối đó lần 2. | Lần 1: khối chuyển trạng thái `opened = true`, cộng đúng phần thưởng (`itemId`, `quantity`, `coins`) và phát sự kiện âm thanh `sfx_qblock_ding`. Lần 2: không cộng thêm bất kỳ vật phẩm hay xu nào. |
| `TC-S1-10` | `AC-05` | `unit` *(ca đúng & ca sai)* | Bấm Tương tác trước NPC Giáo sư Linh, thử phát lệnh đi bộ trong lúc hộp thoại đang mở; sau đó đóng thoại và đi vào cổng Đông khi chưa có `flag_chosen_starter`. | Khi thoại mở: nhân vật giữ nguyên tọa độ `(x, y)` không bị trôi. Khi chạm cổng Đông chưa đủ cờ: kích hoạt thoại nhắc nhở và đẩy nhân vật lùi 1 bước an toàn trong làng. |
| `TC-S1-11` | `AC-06` | `integration` | Khi nhân vật đang đứng tại `(x=18, y=14)` và đã mở 1 Khối `?`, đổi ngôn ngữ `vi` → `en` → `vi`. | Toàn bộ chuỗi UI, tên khu vực và lời thoại đổi đúng sang Tiếng Anh rồi về Tiếng Việt; tọa độ `(18, 14)`, túi đồ và trạng thái Khối `?` đã mở giữ nguyên 100%. |
| `TC-S1-12` | `AC-06` | `unit` *(ca biên & ca sai)* | Khởi tạo `AudioEngine` khi chưa có thao tác người dùng và chỉnh âm lượng ở các biên `-0.5`, `0`, `1`, `1.5` trong môi trường không có `AudioContext`. | Âm lượng tự kẹp về `[0, 1]`; không tự phát nhạc trước `unlock()`; không ném ngoại lệ khi thiếu phần cứng âm thanh. |
| `TC-S1-13` | `AC-07` | `unit` | Mô phỏng sự kiện chạm đa điểm (`pointerId=1` kéo Virtual D-Pad sang phải, đồng thời `pointerId=2` giữ `Dash` và `pointerId=3` chạm `Jump`). | Trạng thái `InputSnapshot` xuất đồng thời `moveX > 0`, `dashHeld = true`, `jumpJustPressed = true`; nhả từng ngón tay không làm mất trạng thái ngón còn giữ. |
| `TC-S1-14` | `AC-01`, `AC-02`, `AC-03`, `AC-04` | `integration` *(Playwright Desktop)* | Mở game trên Chromium `1280×720`, bấm *Bắt đầu*, kiểm tra thuộc tính pixel-perfect của Canvas, dùng phím điều khiển chạy Dash, nhảy qua bậc đá và húc Khối `?` tại sân tập. | Không có lỗi console; chuyển cảnh vào làng ≤ 800ms; nhân vật vượt bậc đá và mở được Khối `?`, HUD cập nhật số xu/vật phẩm mới. |
| `TC-S1-15` | `AC-05`, `AC-06` | `integration` *(Playwright Desktop)* | Tương tác NPC mở hộp thoại Tiếng Việt, mở Cài đặt chuyển sang `English`, đóng Cài đặt và tương tác lại NPC. | Hộp thoại và HUD chuyển sang Tiếng Anh tức thì không tải lại trang, vị trí nhân vật giữ nguyên. |
| `TC-S1-16` | `AC-07` | `integration` *(Playwright Mobile)* | Mở game trên viewport di động có cảm ứng (`390×844` dọc & `844×390` ngang), kiểm tra kích thước nút cảm ứng `≥ 48×48px`, chạm Virtual D-Pad + nút Nhảy. | Cụm phím cảm ứng hiển thị rõ, không đè khuất nhân vật chính, `touch-action: none` ngăn cuộn trang, nhân vật di chuyển & nhảy mượt theo thao tác chạm. |
| `TC-S1-17` | `AC-01`, `AC-06`, `AC-07` | `kiểm tay` | Mở địa chỉ dev server của máy tính trên điện thoại thật cùng mạng Wi-Fi (Safari iOS / Chrome Android), chạm bắt đầu game, nghe nhạc nền *Làng Khởi Nguyên* và dùng hai ngón tay vừa giữ D-Pad vừa bấm Nhảy húc Khối `?`. | Hình ảnh pixel sắc cạnh không bị rỗ/nhòe trên màn Retina; nhạc nền mở ngay sau cú chạm đầu tiên êm dịu; cảm giác nút nhảy và hiệu ứng khối `?` nảy mượt không trễ tay. |

---

## 2. Nhật ký Kết quả Kiểm chứng
*(Sẽ được cập nhật tự động ở giai đoạn `/implement` và đối chiếu độc lập ở giai đoạn `/validate`)*.
