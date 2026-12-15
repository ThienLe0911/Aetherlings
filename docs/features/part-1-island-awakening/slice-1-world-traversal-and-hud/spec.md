> Status: Validated

*(Đã kiểm chứng độc lập & hoàn tất chốt `CHG-04` ngày 2026-12-15: Dual-Layer Crisp Pixel `480×270` + HD Warm Lighting `1280×720 × DPR` + Nhân vật `32×32` Chibi-Heroic + Va chạm `decorProps`; còn `TC-S1-17` kiểm tay trên điện thoại thật).*

# Spec Lát 1 — Khởi động, Di chuyển Overworld 2.5D & Giao diện Đa thiết bị (`slice-1-world-traversal-and-hud`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md) *(áp dụng các quy tắc dùng chung `BR-01`, `BR-07`)*
- **Kiến trúc & Schema dẫn chiếu:** [architecture.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/architecture.md) · [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md) · [sprites-and-audio-catalog.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/product/sprites-and-audio-catalog.md)

---

## 1. Goal
Cung cấp trải nghiệm chơi thử hoàn chỉnh đầu tiên của **Aetherlings**: từ Màn hình Tiêu đề chuyển cảnh mượt vào **Làng Khởi Nguyên (`starter_village`)** ở độ phân giải HD-Pixel `480×270` sắc nét 60fps, cho phép người chơi đi bộ, lướt **Dash**, **Nhảy trục Z** vượt bậc đá/khe suối, **Húc Khối Bí Ẩn (`?` Block)** nhận vật phẩm, tương tác biển báo/NPC bằng hộp thoại song ngữ **Tiếng Việt / Tiếng Anh**, nghe nhạc nền & SFX WebAudio, và điều khiển mượt mà trên cả **Máy tính** lẫn **Điện thoại**.

---

## 2. Business Context
Lát 1 đặt nền móng cho toàn bộ dự án: chốt chất lượng thẩm mỹ *"retro sắc nét, hợp thị hiếu hiện đại"*, chứng minh độ mượt của vòng lặp `60Hz` cùng vật lý vận động kiểu Mario trên bản đồ 2.5D, đồng thời hoàn thiện bộ điều khiển đa thiết bị và hệ thống cấu hình JSON + từ điển song ngữ trước khi đưa hệ thống chiến đấu (Lát 2) và chuỗi 10 bản đồ vào.

---

## 3. User Stories
- **US-01 (Khởi động & Chuyển cảnh):** Là người chơi, tôi muốn thấy màn hình tiêu đề sắc nét với tùy chọn bắt đầu hành trình và chuyển cảnh Iris/Fade mượt mà vào Làng Khởi Nguyên mà không bị giật hay nháy màn hình.
- **US-02 (Vận động Mario-Overworld):** Là người chơi, tôi muốn nhân vật đi bộ, chạy lướt (Dash có bụi pixel), nhảy qua gờ đá/khe suối có bóng đổ co giãn dưới chân và nhảy húc Khối `?` để văng vật phẩm thưởng sống động.
- **US-03 (Khám phá & Hội thoại Khoảng nghỉ):** Là người chơi, tôi muốn tận hưởng không gian Làng Khởi Nguyên yên bình (hoa đung đưa, nước suối lấp lánh, cánh hoa bay, nhạc nền ấm áp) và trò chuyện với NPC / đọc biển chỉ dẫn.
- **US-04 (Đa thiết bị & Song ngữ tức thì):** Là người chơi trên cả máy tính và điện thoại, tôi muốn điều khiển dễ dàng bằng bàn phím hoặc Virtual D-Pad cảm ứng, bật/tắt âm thanh và đổi ngôn ngữ Tiếng Việt ↔ Tiếng Anh ngay trong bảng Cài đặt mà không mất vị trí đang đứng.

---

## 4. Functional Requirements
- **FR-01 (Pipeline Sprite & Khung dựng hình HD-Pixel):**
  - Sinh và nạp các sprite sheet PNG chuẩn bảng màu 32 màu tại `public/assets/sprites/` (`tileset_overworld.png`, `objects_interactive.png`, `characters_sheet.png`, `vfx_and_ui_icons.png`).
  - Dựng thế giới trên buffer gốc `480×270` (`imageSmoothingEnabled = false`), sắp xếp chiều sâu thực thể theo trục Y (`Y-sorting`), có lớp tán cây/mái nhà phía trên (`overhead`), hạt cánh hoa bay và ánh sáng ban ngày ấm áp.
- **FR-02 (Màn hình Tiêu đề & Bộ Chuyển Cảnh):**
  - Hiển thị Màn hình Tiêu đề với logo pixel/HD, nút *Bắt đầu (New Journey)* và *Cài đặt (Settings)*.
  - Thực hiện hiệu ứng chuyển cảnh **Iris Circle Wipe** hoặc **Smooth Cross-Fade** 60fps khi vào bản đồ `starter_village`.
- **FR-03 (Di chuyển, Dash & Trượt góc tường):**
  - Hỗ trợ di chuyển 4/8 hướng chuẩn hóa vận tốc chéo, giữ nút Dash tăng tốc `×1.55` kèm hạt bụi chân.
  - Hỗ trợ trượt góc tường (`corner-sliding` dung sai `4px`) khi chạm sượt mép vật cản để nhân vật không bị khựng cứng.
- **FR-04 (Nhảy trục Z, Gờ đá & Húc Khối `?`):**
  - Bấm nút Nhảy kích hoạt quỹ đạo trục Z (`z > 0`), vẽ bóng elip dưới mặt đất co nhỏ theo độ cao `z`.
  - Khi đang nhảy đủ độ cao hợp lệ, nhân vật vượt qua ô gờ đá một chiều (`ledge`) và khe suối hẹp (`gap` 1 ô); khi đứng dưới đất thì các ô này chặn lại như vật cản.
  - Khi nhảy chạm Khối Bí Ẩn (`?` Block) chưa mở trong `map-items.config.json`, khối nảy lên, đổi sang trạng thái đã mở, phát `sfx_qblock_ding`, hiển thị thông báo nhận phần thưởng và cộng vào túi tạm trong phiên.
- **FR-05 (Tương tác NPC, Biển báo & Hộp thoại):**
  - Đứng đối diện NPC hoặc biển báo ở khoảng cách ≤ 1.2 ô và bấm nút Tương tác sẽ mở hộp thoại sắc nét ở cạnh dưới màn hình, chạy chữ mượt (bấm lần 1 hiện nhanh hết câu, bấm lần 2 qua câu tiếp hoặc đóng).
- **FR-06 (HUD, Cài đặt Song ngữ VI/EN & Âm thanh WebAudio):**
  - Thanh HUD gọn ở góc trên hiển thị Tên khu vực hiện tại (tự trượt ra rồi ẩn gọn khi mới vào map), Tiền xu và nút mở Cài đặt.
  - Bảng Cài đặt cho phép đổi ngôn ngữ `Tiếng Việt (VI)` ↔ `English (EN)` tức thì, chỉnh âm lượng Nhạc nền (`BGM`) / Hiệu ứng (`SFX`) và chọn Chế độ căn nhịp (`Chuẩn` / `Thư Giãn` — lưu sẵn cấu hình cho Lát 2).
- **FR-07 (Điều khiển Máy tính & Cảm ứng Điện thoại):**
  - Máy tính: `WASD` / Phím mũi tên (di chuyển), `Space` (Nhảy / Xác nhận khi đối diện điểm tương tác), `E` / `Enter` (Tương tác), `Shift` / `K` (giữ để Dash / Hủy), `Esc` (Cài đặt).
  - Điện thoại / Thiết bị cảm ứng: hiển thị cụm **Virtual D-Pad** bên trái và các nút cảm ứng lớn, rõ ràng bên phải (`Nhảy`, `Tương tác`, `Giữ Dash`), hỗ trợ chạm đa điểm vừa đi/Dash vừa Nhảy, chặn cuộn và phóng trang trình duyệt.

---

## 5. Business Rules
- Kế thừa `BR-01` (Data-Driven & i18n) và `BR-07` (Độ sắc nét & Hiệu năng 60fps) từ [Spec mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md).
- **BR-S1-01 (Khóa nhảy kép & Rơi an toàn):** Nhân vật chỉ có thể kích hoạt cú nhảy mới khi đã chạm đất (`z === 0`). Nếu hết đà nhảy giữa khe suối không đủ khoảng đáp, hệ thống đẩy nhẹ nhân vật về mép đất hợp lệ gần nhất thay vì kẹt trong ô nước.
- **BR-S1-02 (Tính duy nhất của Khối `?`):** Mỗi `mystery_block` có `persistent: true` chỉ phát thưởng đúng **1 lần**; các lần nhảy húc tiếp theo khối chỉ rung nhẹ và phát âm trầm báo đã rỗng.
- **BR-S1-03 (Chặn cổng ra khỏi làng khi chưa tới Lát 4):** Ở phạm vi Lát 1, khi người chơi bước tới cổng phía Đông ra *Đồng Cỏ Gió Xanh* mà chưa có cờ `flag_chosen_starter`, NPC/hộp thoại nhẹ nhàng nhắc người chơi khám phá sân tập trong làng trước và lùi lại 1 bước an toàn (không văng lỗi thiếu map).
- **BR-S1-04 (Tự mở khóa WebAudio an toàn):** Trình tổng hợp âm thanh không tự phát trước thao tác đầu tiên của người dùng (tránh lỗi Autoplay Policy trên Safari/Chrome Mobile); tự kích hoạt mượt ngay cú click/chạm/phím đầu tiên.

---

## 6. Permissions & Input States
- Khi đang mở **Hộp thoại NPC** hoặc **Bảng Cài đặt**, hệ thống tạm khóa điều khiển vận động trên bản đồ (`walk`, `dash`, `jump`) và chuyển luồng phím/chạm sang điều hướng UI để nhân vật không tự ý chạy đi trong lúc đọc thoại.

---

## 7. Integrations
- **Dữ liệu cấu hình đọc vào:**
  - `src/data/items.config.json` (nhóm vật phẩm cơ bản dùng cho phần thưởng Khối `?`).
  - `src/data/maps/starter_village.map.json` và `src/data/map-items.config.json`.
  - `src/i18n/vi.json` và `src/i18n/en.json`.
- **Tài nguyên hình ảnh:** Pipeline `scripts/generate-sprites.ts` xuất PNG tĩnh vào `public/assets/sprites/`.

---

## 8. Non Functional Requirements
- **Tốc độ khung hình:** Duy trì 60fps ổn định; bước cập nhật logic cố định `16.67ms`, không phát sinh lỗi Console hay uncaught promise rejection.
- **Khả năng đáp ứng màn hình:** Hiển thị cân đối trên màn hình Desktop (`1280×720`, `1920×1080`) và Mobile (`390×844` dọc, `844×390` ngang), các nút cảm ứng có vùng chạm tối thiểu `48×48 CSS px`.

---

## 9. Acceptance Criteria
- **AC-01 (Khởi động & Render HD-Pixel sắc nét):** Mở ứng dụng hiển thị Màn hình Tiêu đề không lỗi console; bấm *Bắt đầu* chuyển cảnh mượt trong ≤ 800ms vào `starter_village` với canvas thế giới `imageSmoothingEnabled === false`, có hoạt ảnh nước/hoa và camera bám nhân vật không lộ viền đen ngoài rìa bản đồ.
- **AC-02 (Đi bộ, Dash & Va chạm trượt góc):** Điều khiển nhân vật đi 4/8 hướng bị chặn đúng tại tường/cây/nước; giữ Dash giúp quãng đường di chuyển trong cùng khoảng thời gian nhanh hơn đi bộ `1.5x–1.6x` kèm hạt bụi; đi sượt góc vật cản ≤ 4px tự trượt qua mượt không bị kẹt.
- **AC-03 (Nhảy trục Z qua Gờ đá & Khe suối):** Khi `z === 0`, nhân vật không đi xuyên qua gờ đá hoặc khe suối 1 ô; khi bấm Nhảy (`z > 0`), bóng đổ co nhỏ dưới chân và nhân vật bay vượt qua được gờ đá một chiều cũng như khe suối 1 ô sang bờ bên kia an toàn.
- **AC-04 (Húc Khối Bí Ẩn `?` nhận thưởng 1 lần):** Nhảy chạm Khối `?` chưa mở tại sân tập làm khối nảy lên, đổi frame sang khối đã mở, cộng đúng số lượng vật phẩm/xu cấu hình trong `map-items.config.json` và hiển thị thông báo; nhảy húc lại lần 2 không cộng trùng phần thưởng.
- **AC-05 (Hộp thoại NPC/Biển báo & Chặn cổng an toàn):** Đứng cạnh NPC Giáo sư Linh hoặc biển báo và bấm Tương tác mở hộp thoại hiển thị đúng nội dung, khóa nhân vật di chuyển cho tới khi đóng thoại; đi tới cổng Đông chưa đủ cờ điều kiện sẽ hiện lời nhắc và giữ nhân vật lại trong làng không gây lỗi.
- **AC-06 (Đổi Song ngữ VI ↔ EN & Âm thanh tức thì):** Mở bảng Cài đặt chuyển ngôn ngữ từ `Tiếng Việt` sang `English` (và ngược lại) làm toàn bộ nhãn UI, tên bản đồ và lời thoại NPC đổi ngôn ngữ ngay lập tức mà vị trí `(x, y)` cùng trạng thái Khối `?` đã mở được giữ nguyên; kéo thanh âm lượng cập nhật gain của WebAudio không gây crash.
- **AC-07 (Tương thích Mobile Touch & Desktop):** Trên viewport di động cảm ứng (`390×844` và `844×390`), cụm Virtual D-Pad và nút `Nhảy / Tương tác / Dash` hiển thị rõ, thao tác chạm điều khiển nhân vật di chuyển và nhảy húc được Khối `?` mà không làm cuộn trang trình duyệt.

---

## 10. Out Of Scope (Thuộc các lát kế tiếp)
- Chọn Tinh Linh khởi đầu vào đội hình thực tế, chạm bụi cỏ vào trận đấu, Action Command, thu phục và tiến hóa (thuộc **Lát 2** & **Lát 4**).
- Lưu `LocalStorage` đa slot, Xuất/Nhập file Save JSON và Cửa hàng mua bán (thuộc **Lát 3**).
- 9 bản đồ ngoài Làng Khởi Nguyên (thuộc **Lát 4, 5, 6**).

---

## 11. Nhật ký Thay đổi — `CHG-01` (2026-12-15): Chuyển Phong cách Cozy Illustrated HD-2D Nature & Khắc phục Phát hiện `/validate`

- **Mục tiêu `CHG-01`:**
  1. Thay đổi toàn bộ pipeline dựng hình từ pixel `480×270` sang **Cozy Illustrated HD-2D Nature (`1280×720 × Math.min(devicePixelRatio, 2)`)** theo [ADR-003](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/decisions/003-hd-2d-illustrated-nature-pipeline.md) để đạt độ sắc nét Retina chân thật và cảm giác thiên nhiên chill.
  2. Đổi tạo hình **Khối Bí Ẩn `[?]`** sang **Đá Cổ Ngữ / Quả Tinh Linh Treo Cành (Ancient Runic Relic)** phát sáng tự nhiên (giữ nguyên mã dữ liệu `mystery_block` trong `map-items.config.json` để tương thích ngược).
  3. Khắc phục triệt để **`HIGH-01`** và **`MEDIUM-01`..`MEDIUM-04`** được ghi nhận trong đợt `/validate` Lát 1.

- **Cập nhật Yêu cầu Chức năng (`FR`) & Kiến trúc:**
  - **Cập nhật `FR-01` (Retina HD-2D Nature & Thiên nhiên Sống động):**
    - Canvas dựng ở độ phân giải logic `1280×720` nhân `Math.min(window.devicePixelRatio, 2)` (`imageSmoothingEnabled = true`, `imageSmoothingQuality = 'high'`).
    - Dùng **Pre-baked Static Terrain Cache** cho nền cỏ chuyển sắc hữu cơ, lối mòn đá cuội viền cỏ mềm, quảng trường đá phiến có rêu (không lộ lưới ô vuông thô).
    - Mô phỏng **Trường Gió (`WindField`) thời gian thực**: hàng trăm cụm cỏ nhọn, hoa dại và lau sậy ven suối uốn lượn liên tục theo sóng gió đa tần và **dạt sang hai bên có độ đàn hồi** khi nhân vật bước/lướt qua.
    - Cây cổ thụ nhiều tầng (thân vân gỗ, bóng tán lá loang lổ trên cỏ, cụm tán cây rung rinh theo gió), suối trong thấy sỏi đáy + gợn caustic + bọt nước + bèo nổi, nhà gỗ có khói trắng bay từ ống khói, tia nắng xiên (sunbeams) và cánh hoa bay.
    - Nhân vật chính & NPC tỷ lệ minh họa 2D mềm mại có nhịp thở, chớp mắt và **khăn choàng bay theo hướng gió/tốc độ chạy**.
  - **Cập nhật `FR-04` (Đá Cổ Ngữ & Khắc phục `HIGH-01` Gờ đá một chiều):**
    - Khi bật nhảy chạm **Đá Cổ Ngữ / Quả Tinh Linh** (`mystery_block`), cổ ngữ nảy lên, bừng sáng vòng rune + hạt nắng vàng và phát thưởng 1 lần (`sfx_qblock_ding` tiếng chuông pha lê cổ ngữ), rồi chuyển về đá cổ đã khai mở.
    - **Khắc phục `HIGH-01`:** Siết gờ đá một chiều đúng hướng (`LEDGE_SOUTH` chỉ nhảy qua khi `dy > 0`, `LEDGE_EAST` chỉ nhảy qua khi `dx > 0`, chặn nhảy ngược chiều) đồng thời mở lối đi bộ thoát ở bờ Tây khe suối `(27..28, 23)` trên `starter_village.map.json` để người chơi từ đảo suối `(32, 21)` quay về không bao giờ bị kẹt (anti-soft-lock).
  - **Cập nhật `FR-05` (Khắc phục `MEDIUM-01` — Hộp thoại chạy chữ 2 nhịp):**
    - Khi mở thoại hoặc sang câu mới, văn bản hiển thị dần theo hiệu ứng **typewriter mượt** (`~45 ký tự/giây`). Bấm nút tương tác/chạm **lần 1** khi chữ đang chạy sẽ **hiện đầy đủ ngay lập tức** toàn bộ câu; bấm **lần 2** khi đã hiện đủ mới chuyển sang câu tiếp hoặc đóng hộp thoại.
  - **Cập nhật `FR-06` (Âm thanh Thiên nhiên Chill):**
    - Bổ sung lớp âm thanh thiên nhiên dịu nhẹ (`Wind & Brook Ambient Bed`) hòa với giai điệu Kalimba/Acoustic thư thái của `bgm_village_breeze` khi người chơi mở khóa âm thanh.
  - **Cập nhật `FR-07` (Khắc phục `MEDIUM-02` — `Space` mở thoại & `Esc` trên Title Screen):**
    - Khi nhân vật đứng dưới đất (`z === 0`) đối diện NPC hoặc biển báo trong tầm tương tác mà hộp thoại đang đóng, bấm `Space` sẽ ưu tiên **mở hộp thoại** thay vì nhảy tại chỗ.
    - Phím `Esc` (hoặc `M`) đóng/mở được bảng **Cài đặt** cả khi đang ở **Màn hình Tiêu đề** lẫn trong bản đồ.
  - **Cập nhật Kiến trúc (`MEDIUM-03` & `MEDIUM-04`):**
    - Chuyển `GameSessionController` sang `src/app/gameSession.ts` để giữ `src/domain/` thuần 100% không import `src/engine/*`.
    - Vòng lặp `GameLoop` truyền `realDeltaSeconds` (kẹp an toàn `<= 0.05s`) cho renderer/wind/particles để tốc độ hoạt ảnh đồng nhất trên cả màn 60Hz, 120Hz và 144Hz, kèm `drawList` tái sử dụng không cấp phát closure mới mỗi frame (Zero-GC).

- **Tiêu chí Chấp nhận Bổ sung (`CHG-01`):**
  - **AC-08 (HD-2D Nature Retina, Sóng gió tương tác & Độc lập tần số quét):** Khi vào `starter_village`, canvas thế giới có kích thước thực `width >= 1280` (`imageSmoothingEnabled === true`), lớp thiên nhiên chạy theo `WindField` thời gian thực với tốc độ không đổi giữa 60Hz và 120Hz; khi nhân vật đi ngang qua cụm cỏ, độ uốn dạt cỏ quanh nhân vật thay đổi rõ ràng rồi đàn hồi trở lại.
  - **AC-09 (Gờ đá một chiều không soft-lock, Thoại 2 nhịp & Điều khiển `Space`/`Esc`):** Người chơi nhảy xuống được qua `LEDGE_SOUTH` (`dy > 0`) và sang phải qua `LEDGE_EAST` (`dx > 0`), bị chặn khi cố nhảy ngược chiều, và vẫn đi bộ thoát được từ đảo suối `(32, 21)` về quảng trường qua lối `(27..28, 23)`; hộp thoại chạy chữ 2 nhịp (bấm lần 1 hiện đủ câu, bấm lần 2 qua câu/đóng); bấm `Space` khi đối diện NPC mở thoại thay vì nhảy; bấm `Esc` đóng được Cài đặt trên Màn hình Tiêu đề.

---

## 12. Nhật ký Thay đổi — `CHG-02` (2026-12-15): Phong cách Modern Crisp Pixel Art × Stardew Valley + Ánh Sáng Ấm Mềm & Không Khí Làng Sinh Động

- **Mục tiêu `CHG-02`:**
  1. Áp dụng kiến trúc dựng hình **Dual-Layer Crisp Pixel World (`480×270`) + HD Dynamic Warm Lighting (`1280×720 × DPR`)** theo [ADR-004 (`Proposed`)](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/decisions/004-modern-crisp-pixel-lighting-pipeline.md), kết hợp chất pixel sắc nét có viền tối tím-than của ảnh mẫu với hơi ấm đồng quê & UI khung gỗ/giấy da của *Stardew Valley*.
  2. Bổ sung chi tiết tạo không khí ấm cúng và sức sống cho **Làng Khởi Nguyên (`starter_village`)**: **lửa trại, chậu đuốc đá phát quầng sáng vàng cam ấm, thùng gỗ, hòm gỗ, gốc cây, tảng đá rêu** và **4–5 Tinh Linh nhỏ dạo quanh bãi cỏ** (Meadow Slime & Bloom Bud), đồng thời vẫn bảo toàn `WindField` cỏ đung đưa/dạt chân và suối chảy.
  3. Bảo toàn 100% logic vận động, chống soft-lock, hội thoại 2 nhịp, song ngữ `VI ↔ EN`, âm thanh WebAudio và khả năng chơi Desktop + Mobile từ `AC-01..AC-07` và `AC-09`.

- **Cập nhật Yêu cầu Chức năng (`FR`):**
  - **Cập nhật `FR-01` (Dual-Layer Crisp Pixel + HD Lighting & Bảng màu Ô-liu / Rêu / Đất nung):**
    - Thế giới được dựng vào offscreen **Pixel World Buffer (`480×270`, `imageSmoothingEnabled = false`)** dùng bộ sprite pixel `16×16` / `32×32` từ `scripts/generate-sprites.ts` (`paletteName: "Aether Verdant Pixel Cozy"`, viền tối tím-than `#262335` đồng nhất).
    - Nền tĩnh dùng **Bitmask Autotiling** + **Pre-baked Static Pixel Terrain Cache**: thảm cỏ ô-liu/rêu dịu, lối mòn đá/đất bo tròn, cụm rừng thông xanh nhiều tầng xen cây tán đỏ nâu mùa thu, **bờ nước đất nung có chiều dày 3D** và mặt nước 3 tầng độ sâu kèm bọt trắng 4 frame.
    - Nhà gỗ nhân vật và Phòng Nghiên Cứu được thiết kế theo phong cách mái ngói, gỗ ấm và cửa sổ sáng kiểu *Stardew Valley*; nhân vật `16×24` pixel có chu kỳ bước 4 hướng, chớp mắt và khăn choàng.
    - Giữ nguyên `WindField` thời gian thực (`realDeltaSeconds` độc lập 60Hz/120Hz/144Hz): cỏ/hoa pixel đung đưa liên tục và dạt sang hai bên khi nhân vật bước/lướt qua.
    - Lớp hiển thị chính **HD Display Canvas (`1280×720 × Math.min(devicePixelRatio, 2)`)** blit Pixel Buffer bằng nearest-neighbor (`imageSmoothingEnabled = false`), sau đó thực hiện **HD Lighting & Atmosphere Pass (`imageSmoothingEnabled = true`)** bằng radial glow sprites pre-baked (Zero-GC) tạo **quầng sáng vàng cam ấm phập phồng** quanh lửa trại, chậu đuốc đá và Đá Cổ Ngữ, cùng tàn lửa bay lên, khói ống khói và đom đóm nhẹ.
  - **Cập nhật `FR-03` / `FR-05` (Props Đời sống & Tinh Linh Dạo Quanh Không Soft-Lock):**
    - Hỗ trợ cấu hình thuần domain `decorProps` (`campfire`, `brazier`, `barrel`, `crate`, `stump`, `boulder`) và `ambientCritters` (`meadow_slime`, `bloom_bud`) trong bản đồ.
    - Đuốc đá và lửa trại đặt tại các điểm nhấn quảng trường, ven hồ, lối vào rừng thông và sân tập; thùng/hòm/gốc cây/đá rêu bố trí tự nhiên bên hông nhà và bìa rừng. Toàn bộ props & Tinh Linh đảm bảo **không chặn đường đi chính, không cản lối thoát đảo suối `(27..28, 23)` và không che khuất hitbox tương tác với NPC hoặc 3 Đá Cổ Ngữ**.
    - Các Tinh Linh dạo quanh bằng bộ mô phỏng thuần domain (`ambientCritters.ts`), chỉ di chuyển/nhún nhảy trong bán kính cỏ hợp lệ quanh điểm gốc (không đi xuống nước, không đè lên tường hay cổng chuyển map).
  - **Cập nhật `FR-06` (Giao diện Khung Gỗ Sồi & Giấy Da Ấm Kiểu Stardew Valley):**
    - Màn hình Tiêu đề, thanh HUD, Hộp thoại 2 nhịp, thông báo nhận thưởng và Bảng Cài đặt dùng phong cách khung gỗ sồi ấm (`#5c3520` / `#8f5633`), nền giấy da kem (`#f7e6c4`), chữ mực nâu tương phản cao, sắc nét trên Desktop lẫn Mobile (nút cảm ứng `≥ 48×48px`, `touch-action: none`, đổi ngôn ngữ `VI ↔ EN` tức thì).

- **Tiêu chí Chấp nhận Bổ sung (`CHG-02`):**
  - **AC-10 (Dual-Layer Crisp Pixel + HD Lighting, Bảng màu & UI Stardew):** Khi vào `starter_village`, Pixel World Buffer chạy ở `480×270` với `imageSmoothingEnabled === false`, Display Canvas có `width >= 1280` nhận blit pixel sắc nét rồi phủ lớp **HD Warm Lighting (`imageSmoothingEnabled === true`)** cho lửa trại, chậu đuốc đá và Đá Cổ Ngữ đang mở; `WindField` làm cỏ pixel đung đưa và dạt quanh nhân vật ổn định giữa 60Hz và 120Hz; UI hiển thị khung gỗ/giấy da ấm áp, rõ nét trên Desktop `1280×720` và Mobile `390×844` / `844×390`.
  - **AC-11 (Props Ấm Áp & Tinh Linh Dạo Quanh An Toàn Không Soft-Lock):** Bản đồ `starter_village` hiển thị đầy đủ lửa trại, chậu đuốc đá, thùng/hòm/gốc cây/đá rêu và tối thiểu 4 Tinh Linh dạo quanh mượt mà trên vùng cỏ hợp lệ mà không bước xuống nước/xuyên tường, không làm kẹt đường thoát đảo suối `(27..28, 23)` hay cản trở tương tác NPC/Đá Cổ Ngữ; toàn bộ hành vi cốt lõi từ `AC-01..AC-07` và `AC-09` tiếp tục đạt 100%.

---

## 13. Nhật ký Thay đổi — `CHG-03` (2026-12-15): Nâng cấp Nhân vật Chuẩn Tiny RPG Chibi-Heroic (`32×32`) & Cơ chế Nạp Asset Ngoài

- **Mục tiêu `CHG-03`:**
  1. Thay thế tạo hình nhân vật `16×24` dạng khối hộp bằng bộ **Tiny RPG Chibi-Heroic `32×32`** tròn đầy, có sức nặng, đổ bóng 4 bậc kèm điểm sáng specular trên tóc/mũ, viền `#262335` sắc nét và phụ kiện đặc trưng nhô ra khỏi silhouette cho từng nhân vật (giúp phân biệt ngay cả tính và nghề nghiệp chỉ qua bóng dáng).
  2. Mở rộng khung hoạt ảnh nhân vật: **Idle thở tự nhiên (`4` frame)** ngay cả khi đứng yên, **Walk/Run nhún mượt (`4` frame × 4 hướng `down/up/left/right`)**, chớp mắt và **pose Nhảy/Lướt** riêng cho Hero.
  3. Cung cấp kiến trúc **Data-Driven External Character Loader** (`src/data/characters.config.json` + `src/domain/characterSpriteSpec.ts`) hỗ trợ cả sheet nội bộ `grid_4dir` (`32×32`) lẫn sheet chuẩn **Tiny RPG Character Pack (`strip_horizontal_2dir`, `100×100` / `32×32` 6–8 frame ngang kèm lật trái/phải và căn tâm chân)** để Owner có thể gắn trực tiếp asset ngoài (như Soldier/Orc hoặc pack mua mới) mà không cần sửa code engine.

- **Chi tiết Cập nhật `FR-01` & Kiến trúc Sprite:**
  - **Tạo hình riêng từng nhân vật (`32×32`, viền `#262335`):**
    - **Hero (`hero`):** Tóc nâu bồng có mái rẽ & highlight, khăn choàng đỏ bay lệch, áo phiêu lưu xanh lam đậm, **ba lô da đeo lưng gắn Ngọc Aether xanh ngọc** ở bên hông và giày bốt rõ nét.
    - **Giáo sư Linh (`npc_professor`):** Tóc trắng búi gọn có điểm sáng, kính mắt nhẹ, áo khoác phòng thí nghiệm trắng viền cổ ngọc lam, tay cầm **gậy pha lê Aether** phát sáng đầu gậy.
    - **Huấn luyện viên Minh (`npc_scout`):** Nón/mũ trùm kiểm lâm xanh rêu, áo choàng vai vàng nâu và **ống đựng bản đồ / dụng cụ huấn luyện đeo chéo sau lưng**.
    - **Kiến trúc sư An (`npc_architect`):** Tóc cam rực buộc gọn kèm **kính thợ mộc trên trán**, tạp dề da trên áo đỏ gạch và **cuộn bản vẽ giấy da nhô khỏi lưng**.
    - **Trưởng lão Mai (`npc_elder`):** Khăn trùm vai tím hoa cà viền hồng đào, tay chống **trượng gỗ gắn đèn lồng vàng ấm**.
  - **Bộ phân giải Sprite Nhân vật thuần Domain (`src/domain/characterSpriteSpec.ts`):**
    - Hỗ trợ hai layout: `grid_4dir` (bảng chuẩn `characters_sheet.png` `32×32`) và `strip_horizontal_2dir` (strip ngang theo chuẩn Tiny RPG `Idle.png` 6 frame, `Walk.png` 8 frame, `Attack.png` 6 frame với tự động lật `flipX` khi quay trái/phải và căn `anchorX/anchorY` dưới chân nhân vật).
    - Tự động validate cấu hình tại `characters.config.json` (báo lỗi rõ ràng khi thiếu `spriteId`, `frameWidth <= 0` hoặc `frameCount <= 0`).

- **Tiêu chí Chấp nhận Bổ sung (`CHG-03`):**
  - **AC-12 (Nhân vật Chibi-Heroic `32×32` & Hoạt ảnh Thở/Bước/Nhảy):** `atlas.json` và `characters_sheet.png` cung cấp đầy đủ 5 nhân vật khung `32×32`, mỗi nhân vật có đủ Idle (`>= 4` frame), Walk 4 hướng (`>= 4` frame/hướng), blink và Jump pose cho Hero; hiển thị sắc nét không nhòe trên Dual-Layer renderer (`480×270` pixel + `1280×720` HD lighting).
  - **AC-13 (Cơ chế Nạp Asset Ngoài Chuẩn Tiny RPG & Hồi quy 100%):** `characterSpriteSpec.ts` (thuần domain, không import `../engine/`) phân giải chính xác frame cho cả `grid_4dir` và `strip_horizontal_2dir` (`100×100` tự lật trái/phải, từ chối config sai); `characters.config.json` khớp 100% với `hero` và các NPC của `starter_village`, đồng thời toàn bộ `AC-01`..`AC-11` tiếp tục xanh 100%.

---

## 14. Nhật ký Thay đổi — `CHG-04` (2026-12-15): Chốt Lát 1 (Chặn Va Chạm Props & Xử lý Phát hiện `/validate`)

- **Theo chỉ đạo chốt Lát 1 của Owner sau `/validate`:**
  1. **`[MEDIUM-02]` Bật chặn va chạm vật lý cho toàn bộ `decorProps` (`collision.ts`, `ambientCritters.ts`):** Nhân vật và các Tinh Linh dạo quanh không được phép đi xuyên qua lửa trại, chậu đuốc đá, thùng gỗ, hòm, gốc cây hay tảng đá, đồng thời bảo toàn lối đi chính & lối thoát đảo suối `(27..28, 23)` không soft-lock.
  2. **`[HIGH-01]` Sửa lỗi fallback ảnh ngoài `strip_horizontal_2dir` (`characterSpriteSpec.ts`, `renderer.ts`):** Khi ảnh ngoài đang tải hoặc lỗi 404, trả về đồng bộ cả frame `32×32` từ cấu hình `grid_4dir` mặc định thay vì cắt `100×100` lên `characters_sheet.png`.
  3. **`[MEDIUM-01]` & `[LOW-01..02, 06]`:** Pre-bake `vignetteCanvas` một lần (Zero-GC), tách `pushEntity` thành method cấp class, dùng `sampleTreeSway` cho cây, sửa comment `y=160`/`y=176`, đồng bộ `title.badge` và gắn console error check cho đủ cả 3 test E2E.
  4. **`[MEDIUM-03]`:** Siết `validateCharactersConfig` kiểm tra tường minh `mode`, `imagePath` rỗng và `jump`/`attack` anims mà không ném `TypeError`.
  5. **Đồng bộ `AGENTS.md`, `architecture.md`, `Spec mẹ` (`BR-07`)** theo `ADR-004 (Accepted)`.
