# ADR 001: Chọn TypeScript + Vite + Custom 2D Pixel Engine (Canvas2D + WebAudio) + Vitest + Playwright

- Status: Superseded by 003
- Date: 2026-12-14
- Người đề xuất: PM / Agent (dựa trên trao đổi Discovery với Owner)

## Context
Dự án **Aetherlings** yêu cầu một game 2D Pixel khám phá & huấn luyện sinh vật chạy mượt mà 60fps không giật lag trên cả máy tính và trình duyệt điện thoại, có đồ họa retro sắc nét hợp thị hiếu hiện đại, có cơ chế nhảy trục Z/húc khối kiểu Mario kết hợp chiến đấu theo lượt căn nhịp, thời lượng chơi Phần 1 trên 60 phút, và đặc biệt phải kiểm thử tự động chặt chẽ (vòng tự kiểm chứng SPDD) từ logic nghiệp vụ tới hiển thị UI.

## Options

### Phương án A: TypeScript + Vite + Custom 2D Pixel Engine (Canvas2D + WebAudio) + Vitest + Playwright
- **Ưu điểm:**
  - Tải siêu nhanh, bundle gọn nhẹ (<150KB code), không gánh runtime dư thừa gây tụt FPS trên trình duyệt di động.
  - Kiểm soát 100% pipeline render pixel-perfect (`480×270` integer/crisp upscale + lớp UI HD sắc nét cho dấu Tiếng Việt + ánh sáng mềm + chuyển cảnh Iris/Fade mượt).
  - Vật lý 2.5D giả lập trục Z (nhảy bậc đá, bóng đổ động, húc khối `?`) và vòng lặp căn nhịp Action Command chính xác từng mili-giây.
  - Tách lớp Domain thuần TypeScript giúp `Vitest` chạy hàng trăm unit test trong vài trăm mili-giây không cần giả lập WebGL.
- **Nhược điểm:**
  - Phải tự viết bộ nạp sprite atlas, tilemap renderer, tween và bộ tổng hợp âm thanh WebAudio (tuy nhiên các module này nhỏ gọn và hoàn toàn chủ động).

### Phương án B: TypeScript + Vite + Phaser 3 + Vitest + Playwright
- **Ưu điểm:** Có sẵn Scene manager, Tween và Tilemap loader.
- **Nhược điểm:** Bundle nặng (~1.2MB), text Tiếng Việt trên Canvas WebGL dễ bị rỗ hoặc nhòe khi scale pixel art nếu không tách DOM overlay, khó kiểm thử headless logic vật lý trong Node/Vitest vì phụ thuộc chặt vào `window`/`WebGLRenderingContext`, và vẫn phải tự viết hệ thống nhảy trục Z 2.5D cũng như RPG Battle FSM.

### Phương án C: Công cụ đóng gói riêng (RPG Maker / Godot Web Export)
- **Ưu điểm:** Có sẵn trình dựng map trực quan.
- **Nhược điểm:** Bản xuất Web WASM rất nặng (20–40MB), khởi động chậm trên Safari iOS, khó tùy biến UI cảm ứng hiện đại và khó tích hợp pipeline test tự động chuẩn SPDD (`Vitest` + `Playwright`).

## Decision
*(Chờ Owner duyệt chuyển Status sang Accepted — Phương án đã được Owner chọn trong bước Discovery là Phương án A).*

## Consequences
- Khởi tạo dự án với `typescript`, `vite`, `vitest`, `@playwright/test` (và thư viện sinh PNG nhẹ cho pipeline `scripts/generate-sprites.ts` nếu cần, hoặc encoder PNG thuần TypeScript không phụ thuộc native binary).
- Tách bạch `src/domain` (không chứa API trình duyệt) và `src/engine` + `src/ui` (Canvas2D, DOM HUD, WebAudio, Touch/Keyboard).
