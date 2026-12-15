# ADR 004: Pipeline Dựng Hình Dual-Layer Crisp Pixel World (`480×270`) + HD Dynamic Warm Lighting (`1280×720 × DPR`) & UI Khung Gỗ Stardew

- Status: Accepted
- Date: 2026-12-15
- Người đề xuất: PM / Agent (theo chỉ đạo định hướng mỹ thuật kết hợp Ảnh mẫu Indie Pixel Art + Stardew Valley từ Owner)
- Supersedes: ADR 003 *(chỉ cập nhật trạng thái `Superseded by 004` tại `ADR 003` khi ADR này được Owner duyệt sang `Accepted`)*

## Context
Sau đợt triển khai `CHG-01` (phong cách minh họa vector HD-2D `ADR-003`), Owner đánh giá hướng vector chưa đạt đúng chất cảm thẩm mỹ mong muốn và cung cấp ảnh tham chiếu **Modern Crisp Pixel Art** kết hợp **Stardew Valley**:
1. **Pixel `16×16` sắc nét tuyệt đối** (không mờ kiểu vector, không khối vuông 8-bit thô): mọi cây cối, đá, thùng gỗ, bờ nước và sinh vật đều có **viền tối tím-than đồng nhất (`#262335`)** giúp nổi khối rõ rệt, kết hợp **Bitmask Autotiling** để nền cỏ, lối mòn và bờ nước nối liền mạch không lộ lưới ô vuông.
2. **Bảng màu thiên nhiên dịu, trầm ấm & chiều sâu 3D:** cỏ ô-liu/rêu dịu, tán thông xếp tầng xen lẫn cây tán nâu-đỏ mùa thu, **bờ nước đất nung có chiều dày 3D** cùng bọt sóng trắng và mặt nước chia 3 tầng độ sâu.
3. **Ánh sáng mềm hiện đại phủ lên nền pixel (HD Lighting over Crisp Pixel):** quầng sáng vàng cam ấm áp phập phồng quanh **lửa trại, chậu đuốc đá, Đá Cổ Ngữ** kèm tàn lửa bay lên và khói ống khói, trong khi **cỏ/hoa pixel vẫn đung đưa và dạt theo bước chân** nhờ `WindField` thời gian thực.
4. **Hơi ấm đời sống kiểu Stardew Valley:** nhà gỗ mái ngói chi tiết, props đời sống (thùng gỗ, hòm, gốc cây, đá rêu), các Tinh Linh nhỏ dạo quanh bãi cỏ làng, nhân vật tỷ lệ `16×24` pixel có hồn (bước chân, chớp mắt, khăn choàng) và hệ thống UI khung gỗ sồi ấm + giấy da kem dễ đọc trên cả Desktop lẫn Mobile.

Dự án vẫn phải giữ nguyên các lợi thế kỹ thuật hiện có: `TypeScript strict + Vite + Vitest + Playwright`, không cài dependency ngoài, 60fps ổn định (Zero-GC, `realDeltaSeconds` độc lập 60Hz/120Hz/144Hz), và tách tầng `src/domain/**` thuần 100%.

## Options

### Phương án A (Đề xuất): Dual-Layer Crisp Pixel World (`480×270`, `imageSmoothingEnabled = false`) + HD Dynamic Warm Lighting Overlay (`1280×720 × Math.min(DPR, 2)`, `imageSmoothingEnabled = true`) + Stardew Wood & Parchment UI
- **Kiến trúc dựng hình 3 lớp:**
  - **Lớp 1 — Offscreen Pixel World Buffer (`480×270`, 30 × 16.875 ô `16×16px`, `imageSmoothingEnabled = false`):**
    - Mọi nền địa hình tĩnh (cỏ hữu cơ, lối mòn bo tròn, bờ nước đất nung 3D, mặt nước 3 tầng độ sâu) được tiền kết xuất bằng **Bitmask Autotiling** vào **Static Pixel Terrain Cache**.
    - Cỏ và hoa pixel đung đưa theo `WindField` thời gian thực (`realDeltaSeconds`) và dạt ra hai bên quanh chân nhân vật; sóng nước, lửa trại (4 frame), chậu đuốc đá (4 frame), nhà gỗ mái ngói Stardew, props đời sống, **2 loài Tinh Linh làng dạo quanh**, và nhân vật `16×24` pixel được vẽ theo thứ tự `Y-sorting` (Zero-GC draw pool) với viền tối tím-than `#262335`.
  - **Lớp 2 — HD Display Canvas (`1280×720 × Math.min(devicePixelRatio, 2)`):**
    - Bước 2a: Blit trọn lớp Pixel World lên Display Canvas với `imageSmoothingEnabled = false` (nearest-neighbor) để giữ từng hạt pixel sắc như dao cạo trên mọi màn Retina/4K/Mobile.
    - Bước 2b: Bật `imageSmoothingEnabled = true` cho **HD Dynamic Lighting & Atmosphere Pass** dùng radial glow sprites cache sẵn (`lighter` / `screen` blend) phủ quầng sáng vàng cam ấm phập phồng quanh lửa trại, chậu đuốc đá và Đá Cổ Ngữ, cùng tàn lửa ấm, khói ống khói và đom đóm nhẹ.
  - **Lớp 3 — Stardew-Style Cozy Wood & Parchment UI:**
    - Màn hình Tiêu đề, HUD, Hộp thoại 2 nhịp và Bảng Cài đặt dùng viền gỗ sồi (`#5c3520` / `#8f5633`), nền giấy da kem (`#f7e6c4`), chữ mực nâu tương phản cao, giữ nguyên nút cảm ứng Mobile `≥ 48×48px` và đổi song ngữ `VI ↔ EN` tức thì.
- **Ưu điểm:**
  - Tái hiện chính xác 100% chất lượng hình ảnh của ảnh tham chiếu & *Stardew Valley*: pixel cực kỳ sắc nét không bị mixel/mờ, nhưng ánh sáng ấm, lửa và không khí lại mềm mại hiện đại.
  - Chi phí CPU/GPU cực thấp (vẽ lớp thế giới ở `480×270` rồi blit phóng đại + phủ vài radial glow sprite đã pre-bake), đảm bảo 60fps trên mọi điện thoại tầm trung.
  - Không cần cài thêm bất kỳ thư viện ngoài nào; giữ nguyên toàn bộ vật lý `src/domain/**` và pipeline test `Vitest + Playwright`.
- **Nhược điểm:**
  - Cần viết bộ sinh sprite pixel thủ công (`scripts/generate-sprites.ts`) cho toàn bộ autotile, cây thông, cây mùa thu, nhà Stardew, props và nhân vật/Tinh Linh.

### Phương án B: Tiếp tục dùng Vector HD-2D (`ADR-003`) nhưng thêm nét viền đen dày kiểu Cel-shaded
- **Ưu điểm:** Tận dụng lại một phần lớn renderer `CHG-01`.
- **Nhược điểm:** Vẫn là đồ họa vector trơn, thiếu hẳn kết cấu hạt pixel `16×16` sắc nét và cảm giác thủ công ấm áp đặc trưng của ảnh mẫu lẫn *Stardew Valley*.

### Phương án C: Cài PixiJS / WebGL 2D với Fragment Shader Ánh sáng & Tilemap
- **Ưu điểm:** Hỗ trợ lightmap GPU phức tạp.
- **Nhược điểm:** Thêm ~350KB dependency ngoài (trái nguyên tắc gọn nhẹ), tăng rủi ro WebGL context loss trên Safari Mobile và làm phức tạp headless E2E testing.

## Decision
*(Để trống tới khi Owner duyệt chuyển Status sang Accepted).*

## Consequences
- Giữ nguyên stack `TypeScript + Vite + Vitest + Playwright`, không cài dependency ngoài.
- `WorldRenderer` quản lý 2 tầng rõ ràng: **Offscreen Pixel Buffer (`480×270`, `imageSmoothingEnabled = false`)** và **HD Display Canvas (`1280×720 × Math.min(devicePixelRatio, 2)`, bật `imageSmoothingEnabled = true` riêng cho pass ánh sáng ấm HD)**.
- `scripts/generate-sprites.ts` xuất bộ **Crisp 16×16 / 32×32 Pixel Sheets** theo bảng màu `"Aether Verdant Pixel Cozy"` (`#262335` outline, ô-liu/rêu/mùa thu, bờ nước đất nung 3D, lửa trại, đuốc đá, nhà Stardew, nhân vật `16×24`, 2 loài Tinh Linh làng) vào `public/assets/sprites/*` + `atlas.json`.
- `src/domain/types.ts`, `src/domain/dataLoader.ts` và `starter_village.map.json` mở rộng thuần domain để cấu hình `decorProps` (lửa trại, đuốc đá, thùng, hòm, gốc cây, đá rêu) và `ambientCritters` (Tinh Linh dạo quanh có bán kính an toàn không gây soft-lock).
- Sau khi `ADR-004` được Owner duyệt `Accepted`, đề xuất cập nhật `docs/architecture/architecture.md` và `docs/product/sprites-and-audio-catalog.md` đồng bộ theo pipeline mới.
