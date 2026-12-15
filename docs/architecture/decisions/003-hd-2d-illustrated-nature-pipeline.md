# ADR 003: Chuyển Pipeline Dựng Hình sang Cozy Illustrated HD-2D Nature (Retina Canvas2D + Sóng Gió Thiên Nhiên Thời Gian Thực)

- Status: Superseded by 004
- Date: 2026-12-15
- Người đề xuất: PM / Agent (theo chỉ đạo đổi phong cách mỹ thuật từ Owner sau kiểm chứng Lát 1)
- Supersedes: ADR 001 *(chỉ cập nhật trạng thái `Superseded by 003` tại `ADR 001` khi ADR này được Owner duyệt sang `Accepted`)*

## Context
Sau khi xem ảnh chụp thực tế Lát 1 với pipeline `480×270` pixel vuông phóng đại (`imageSmoothingEnabled = false`) của `ADR 001`, Owner đánh giá phong cách khối vuông phóng to vẫn mang cảm giác thô/cổ điển, chưa đạt được độ sắc nét hiện đại và bầu không khí **2D chân thật, có thiên nhiên sống động (cây cỏ đung đưa theo gió), mang vibe chill khám phá**.

Dự án vẫn cần giữ toàn bộ lợi thế kỹ thuật của `ADR 001`: TypeScript strict + Vite, chạy mượt 60fps trên cả Desktop lẫn Mobile, không tăng nặng bundle, tách tầng Domain thuần để kiểm thử tự động 100% với Vitest + Playwright.

## Options

### Phương án A (Đề xuất): Native Retina HD-2D Canvas (`1280×720 × Math.min(devicePixelRatio, 2)`) + Pre-baked Static Terrain Cache + Real-time `WindField` & Procedural Botanical Animation
- **Ưu điểm:**
  - Đường cong, tán lá, ngọn cỏ, ánh sáng xuyên tán cây, sỏi dưới lòng suối và nhân vật đạt độ sắc nét tuyệt đối trên màn hình Retina/4K lẫn OLED điện thoại (`imageSmoothingEnabled = true`, `imageSmoothingQuality = 'high'`).
  - Mô phỏng **Trường Gió (`WindField`) thời gian thực**: hàng trăm cụm cỏ, hoa dại và lau sậy uốn cong mềm mại theo sóng gió liên tục (`sin/cos` đa tần) và **tự động dạt sang hai bên có độ đàn hồi** khi nhân vật bước/lướt qua.
  - Cây cối nhiều tầng (thân vỏ gỗ, rễ, bóng lá đung đưa trên cỏ, cụm tán cây rung rinh theo gió, lá/cánh hoa bay); suối trong suốt thấy đáy sỏi, bọt bờ và gợn caustic phản chiếu ánh sáng.
  - Giữ nguyên kích thước bundle siêu nhẹ, không cài thêm WebGL engine nặng, đảm bảo 60fps mượt nhờ **Pre-baked Static Terrain Cache** & **Zero-GC hot path** (tính thời gian thực theo `realDeltaSeconds` độc lập 60Hz/120Hz/144Hz).
  - Bổ sung lớp âm thanh thiên nhiên chill (tiếng gió lùa qua lá, tiếng suối chảy êm, chim hót xa kết hợp hợp âm acoustic/kalimba qua WebAudio).
- **Nhược điểm:**
  - Cần xây dựng bộ render thiên nhiên hữu cơ nhiều lớp và tối ưu cache nền tĩnh để điện thoại tầm trung vẫn duy trì ổn định 60fps.

### Phương án B: Dùng PixiJS / WebGL 2D + GLSL Wind Shaders
- **Ưu điểm:** Xử lý hàng nghìn sprite lá bằng GPU shader.
- **Nhược điểm:** Cài thêm dependency lớn (~350KB), tăng độ phức tạp quản lý WebGL context loss trên Safari iOS và làm nặng quy trình kiểm thử headless.

### Phương án C: Tiếp tục dùng Pixel Art nhưng tăng kích thước tile lên `32×32`
- **Ưu điểm:** Ít thay đổi cấu trúc renderer cũ.
- **Nhược điểm:** Vẫn là phong cách pixel vuông, chưa đạt cảm giác **2D chân thật, thiên nhiên mềm mại và chill** như Owner yêu cầu.

## Decision
*(Để trống tới khi Owner duyệt chuyển Status sang Accepted).*

## Consequences
- Giữ nguyên stack `TypeScript + Vite + Vitest + Playwright`, không cài dependency ngoài.
- Chuyển độ phân giải dựng hình Canvas sang **Retina HD-2D (`1280×720 × Math.min(devicePixelRatio, 2)`)**, `imageSmoothingEnabled = true`, `imageSmoothingQuality = 'high'`.
- Tạo hình **Khối Bí Ẩn `?`** cũ trên bản đồ chuyển thành **Đá Cổ Ngữ / Quả Tinh Linh Treo Cành (Ancient Runic Relic)** phát sáng tự nhiên (giữ nguyên mã dữ liệu `mystery_block` trong `map-items.config.json` để tương thích ngược toàn bộ dữ liệu & cơ chế bật nhảy nhận thưởng).
- Cập nhật `scripts/generate-sprites.ts` sang sinh bộ **HD Botanical & Character Painted Textures** lưu trong `public/assets/sprites/` kèm `atlas.json`.
- Tách tầng kiến trúc chuẩn: chuyển `gameSession.ts` từ `src/domain/` sang `src/app/` (`MEDIUM-03`), và truyền `realDeltaSeconds` cho hoạt ảnh thiên nhiên để độc lập tần số quét 60Hz/120Hz/144Hz (`MEDIUM-04`).
