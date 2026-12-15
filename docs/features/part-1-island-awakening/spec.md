> Status: Validated (2026-12-15)

*(Cập nhật 2026-12-15: đồng bộ kiến trúc Dual-Layer Crisp Pixel `480×270` + HD Warm Lighting `1280×720 × DPR` theo `ADR-004 Accepted`).*

# Spec Mẹ — Feature: Aetherlings Phần 1 (`part-1-island-awakening`)

Tài liệu dẫn chiếu:
- Tầm nhìn: [vision.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/vision/vision.md)
- Kiến trúc & Schema: [architecture.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/architecture.md) · [data-schemas.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/data-schemas.md)
- GDD & Tài nguyên: [game-design-document.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/product/game-design-document.md) · [sprites-and-audio-catalog.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/product/sprites-and-audio-catalog.md)

---

## 1. Goal (Mục tiêu)
Xây dựng hoàn chỉnh **Aetherlings — Phần 1: Phong Ấn Đảo Tinh Linh**, một tựa game 2D **Cozy Illustrated HD-2D Nature** khám phá bản đồ & huấn luyện Tinh Linh chạy mượt 60fps trên cả **Máy tính** và **Điện thoại**, hỗ trợ **Song ngữ VI/EN**, **lưu/đồng bộ tiến trình xuyên thiết bị**, có **thời lượng phá đảo > 60–90 phút** với nhịp điệu hài hòa giữa khám phá vận động linh hoạt (Dash, Nhảy trục Z, Đá Cổ Ngữ), chiến đấu theo lượt căn nhịp và các khoảng nghỉ thiên nhiên thư thái, đồng thời chừa sẵn cơ chế mở rộng sang Phần 2.

---

## 2. Business Context (Bối cảnh & Lý do Tách Lát)
Đây là dự án game đầy đủ có:
- Nhiều luồng hành vi người dùng độc lập (di chuyển/nhảy/húc khối trên overworld, chiến đấu căn nhịp/thu phục/tiến hóa, lưu xuất state đa thiết bị, và 3 chương hành trình qua 10 bản đồ với 4 khoảng nghỉ).
- Tổng số tiêu chí chấp nhận (AC) và số lượng task vượt xa ngưỡng đơn lẻ (> 7 AC, > 6 tasks).

Theo quy tắc SPDD, feature được quản lý bằng **Spec mẹ** này và tách thành **6 lát cắt (`slices`) theo hành vi người dùng** — mỗi lát đều chơi thử được trực tiếp, kiểm thử tự động độc lập (`Vitest` + `Playwright`) và rollback an toàn.

---

## 3. Luồng Tổng (Overall User Flows)
1. **Luồng Khởi đầu & Làm quen:** Mở màn hình chính (chọn Chơi Mới / Tiếp Tục / Nhập Save / Ngôn ngữ VI-EN) → Bước vào *Làng Khởi Nguyên* → Gặp Giáo sư Linh chọn 1 trong 3 Tinh Linh khởi đầu → Tập nhảy bậc đá, lướt Dash và chạm Đá Cổ Ngữ / Quả Tinh Linh tại sân tập.
2. **Luồng Khám phá & Khoảng nghỉ (Core Exploration Loop):** Đi qua các vùng sinh thái → Nhảy vượt gờ đá/khe suối, mở công tắc cầu, tìm Đá Cổ Ngữ ẩn → Dừng chân tại *Lửa Trại / Thị Trấn / Quán Trà / Suối Nước Nóng* để hồi phục miễn phí, mua vật phẩm, trò chuyện NPC và nhận nhiệm vụ phụ.
3. **Luồng Chiến đấu, Thu phục & Huấn luyện (Core Combat & Training Loop):** Chạm Tinh Linh hoang dã hoặc Huấn luyện viên → Chuyển cảnh Iris mượt vào trận đấu → Chọn chiêu/ngọc/vật phẩm + bấm căn nhịp **Action Command** khi công/thủ → Thu phục Tinh Linh mới vào Đội hình/Kho & cập nhật **AetherDex** → Nhận EXP, lên cấp, học chiêu và **Tiến hóa**.
4. **Luồng Phá đảo Phần 1 & Mở đường Phần 2:** Chinh phục 3 Đền Nguyên Tố (*Thảo Mộc → Thủy Triều → Lôi Quang*) → Mở đường lên *Đỉnh Phong Ấn* đánh bại và hóa giải *Aetherion* → Xem màn hình Vinh Danh Phá Đảo, tự động lưu dấu sao `part1Cleared = true`, mở khóa khảo sát *Cánh Cổng Cổ Đại Phương Bắc* chờ Phần 2.

---

## 4. Quy tắc Nghiệp vụ Dùng Chung (Shared Business Rules)
*(Các lát cắt con sẽ dẫn chiếu trực tiếp tới mã `BR-xx` tại đây, không sao chép lại)*:
- **BR-01 (Data-Driven & i18n):** 100% thông số vật phẩm, Tinh Linh, chiêu thức, bản đồ, vật thể tương tác và kịch bản đọc từ `src/data/*.json`; 100% văn bản hiển thị tra qua `src/i18n/{vi,en}.json`. Đổi ngôn ngữ áp dụng tức thì không làm gián đoạn phiên chơi.
- **BR-02 (Đội hình & Kho Tinh Linh):** Đội hình mang theo tối đa **4 Tinh Linh**; khi thu phục loài thứ 5 trở đi, Tinh Linh tự động chuyển vào *Kho Tinh Linh (Sanctuary Box)* và có thể hoán đổi tại bất kỳ Trạm Nghỉ / Lửa Trại nào.
- **BR-03 (Không trừng phạt nặng khi thất bại):** Khi cả đội Tinh Linh ngất (0 HP), người chơi không bị mất vật phẩm hay EXP đã đạt được; hệ thống chuyển cảnh êm về **Khoảng nghỉ gần nhất** (`lastHavenRespawn`) và hồi phục 100% đội hình.
- **BR-04 (Quy tắc Thu phục):** Chỉ được tung Ngọc Aether lên Tinh Linh hoang dã (hoặc trận tái đấu Tinh Linh Huyền Thoại sau phá đảo); không thể thu phục Tinh Linh của Huấn luyện viên khác (ném ngọc sẽ bị chặn nhưng không mất lượt/không mất ngọc, kèm thông báo rõ ràng).
- **BR-05 (Trợ năng Căn nhịp Action Command):** Cài đặt luôn có 2 chế độ căn nhịp: `Chuẩn (Standard)` (cửa sổ bấm phản xạ kiểu Mario RPG) và `Thư Giãn (Relaxed)` (mở rộng cửa sổ bấm `×1.6` và tự đỡ đòn cơ bản) để phù hợp mọi thời điểm chơi.
- **BR-06 (Chuẩn Lưu Trữ & Tương thích Phần 2):** Mọi dữ liệu lưu đều gắn `schemaVersion: 1` và khối `expansionHooks` (`part1Cleared`, `northernAstralGateInspected`, `astralRelicShards`). Trình nạp file Save JSON bên ngoài phải kiểm tra hợp lệ trước khi ghi đè; nếu file hỏng thì từ chối an toàn và giữ nguyên state hiện hành.
- **BR-07 (Độ sắc nét Dual-Layer Crisp Pixel + HD Lighting & Hiệu năng):** Thế giới dựng trên Pixel World Buffer (`480×270`, `imageSmoothingEnabled = false`, autotile bờ nước đất nung 3D, viền `#262335`, nhân vật `32×32` Chibi-Heroic) rồi blit sắc nét lên Display Canvas (`1280×720 × Math.min(devicePixelRatio, 2)`) và phủ HD Dynamic Warm Lighting (`imageSmoothingEnabled = true`, pre-baked glow sprites Zero-GC); sóng gió thiên nhiên thời gian thực (`WindField`) tính theo `realDeltaSeconds` độc lập 60Hz/120Hz/144Hz; UI khung gỗ/giấy da Stardew sắc nét và duy trì 60fps ổn định. *(Cập nhật theo ADR-004 Accepted, thay thế ADR-003).*

---

## 5. Non-Functional Requirements & Out Of Scope Dùng Chung
- **Hiệu năng & Thiết bị:** Tải trang lần đầu nhanh (< 1.5s trên mạng nội bộ/broadband), vòng lặp 60Hz ổn định không rò rỉ bộ nhớ, hỗ trợ đầy đủ Bàn phím/Chuột trên Desktop và Virtual D-Pad + Nút cảm ứng đa điểm trên Mobile (dọc & ngang).
- **Out Of Scope ở Phần 1 (Chừa cho Phần 2+):**
  - Chơi mạng PvP / Co-op trực tuyến hoặc lưu đám mây cần tài khoản đăng nhập (Phần 1 dùng LocalStorage + Xuất/Nhập file Save JSON).
  - Lục địa phía bên kia *Cánh Cổng Cổ Đại Phương Bắc*, tiến hóa Bậc 3 trên Lv.30 và tính năng *Nông trại Lai tạo Tinh Linh* (đã chừa sẵn hook trong dữ liệu & bản đồ).

---

## 6. Danh sách Lát cắt (Slices) & Thứ tự Triển khai

| Thứ tự | Mã lát (`docs/features/part-1-island-awakening/<lát>/`) | Mục tiêu hành vi người dùng (1 dòng) | Phụ thuộc | Lý do tách lát |
|---|---|---|---|---|
| **1** | `slice-1-world-traversal-and-hud` | Khởi động game, đi bộ/Dash/Nhảy trục Z/chạm Đá Cổ Ngữ mượt 60fps tại *Làng Khởi Nguyên* phong cách HD-2D Nature (cây cỏ đung đưa theo gió, suối trong chill) trên cả Desktop & Mobile kèm VI/EN và âm thanh thiên nhiên. | Không | Chốt sớm chất lượng hình ảnh Cozy HD-2D Nature, cảm giác điều khiển overworld và khung đa thiết bị. |
| **2** | `slice-2-battle-capture-and-training` | Chạm quái hoang dã, đấu theo lượt căn nhịp Action Command, tung ngọc thu phục, nhận EXP lên cấp/tiến hóa và mở Menu Đội hình/Túi đồ/AetherDex. | Lát 1 | Hoàn thiện trọn vẹn vòng lặp cốt lõi Pokémon × Mario RPG độc lập với độ dài cốt truyện. |
| **3** | `slice-3-save-state-and-rest-havens` | Nghỉ ngơi hồi phục tại Lửa Trại/Trạm Nghỉ, mua sắm Cửa hàng, Auto-save, 3 Slot lưu tay và Xuất/Nhập file Save JSON đa thiết bị. | Lát 1, Lát 2 | Đảm bảo lưu state xuyên thiết bị và cơ chế "Khoảng nghỉ" hoạt động chắc chắn trước khi mở rộng 10 bản đồ. |
| **4** | `slice-4-act1-meadow-and-forest-shrine` | Chơi trọn vẹn Chương 1 (~25 phút): nhận Tinh Linh khởi đầu, vượt *Đồng Cỏ Gió Xanh*, nghỉ ở *Trạm Lửa Trại*, giải đố *Rừng Nấm Phát Quang* và thắng *Thủ Lĩnh Đền Thảo Mộc*. | Lát 3 | Giao phân đoạn hành trình đầu tiên hoàn chỉnh để cân bằng nhịp độ khám phá — nghỉ ngơi — đấu trùm. |
| **5** | `slice-5-act2-harbor-and-tidal-shrine` | Chơi trọn vẹn Chương 2 (~25–30 phút): ghé *Thị Trấn Hải Đăng & Quán Trà* làm nhiệm vụ phụ, leo *Đèo Đá Dựng* nhiều tầng nhảy, giải đố *Hang Pha Lê* và thắng *Thủ Lĩnh Đền Thủy Triều*. | Lát 4 | Mở rộng chiều sâu tiến hóa bậc 2, địa hình nhảy nhiều tầng và hệ thống nhiệm vụ phụ. |
| **6** | `slice-6-act3-summit-finale-and-epilogue` | Chơi trọn vẹn Chương 3 & Hậu phá đảo (~25–30 phút): nghỉ tại *Suối Nước Nóng*, vượt *Thung Lũng Lôi Vân & Đền Lôi Quang*, thắng *Trùm Cuối Đỉnh Phong Ấn*, lưu Vinh Danh và mở khóa *Cổng Cổ Đại* chờ Phần 2. | Lát 5 | Khép lại trọn vẹn hành trình > 65–95 phút của Phần 1 và kích hoạt các hook tương thích tiến cho Phần 2. |
