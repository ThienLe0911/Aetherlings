> Status: Approved (2026-12-30 — Tự duyệt theo ủy quyền Chủ dự án)

# Spec — Lát 5 (V7.5): Polish Hoàn Chỉnh — Live Minimap, Title Screen Live & Màn Kết Phần 1

## Goal
Đánh bóng toàn diện ấn tượng đầu tiên và khả năng dẫn đường trong thế giới 5 vùng: **Live Minimap** hiển thị địa hình + dấu `?` kho báu chưa nhặt, **Live Title Screen** nổi bật trên cảnh rừng 3D đang chạy thật, và **Màn Kết Phần 1** tổng kết thành tích kèm nút xuất file lưu cho Phần 2.

## Business Context
Hoàn thiện trải nghiệm người dùng đầu-cuối để Aetherlings Phần 1 ra dáng một sản phẩm indie chỉn chu ngay từ giây đầu mở link tới khoảnh khắc chiến thắng cuối cùng.

## User Stories
- Là người chơi mới, tôi muốn thấy màn chào **Aetherlings — Khúc Hát Rừng Cổ** ngay trên khu rừng sống động với nút `Bắt Đầu / Tiếp Tục`.
- Là người chơi đang khám phá, tôi muốn nhìn **Minimap góc màn hình** để biết hướng Đền Trăng, Cổng, Boss và vị trí `?` kho báu còn sót.
- Là người chơi đã phá đảo Phần 1, tôi muốn thấy bảng tổng kết thành tích và tải file lưu mang sang Phần 2.

## Functional Requirements
1. **Live Minimap (`<canvas data-testid="v7-minimap" width="204" height="54">`):** vẽ real-time địa hình, bệ, hero (cyan), Đền (xanh/vàng), Cổng (tím), Boss (đỏ), dấu `?` vàng cho Ấn/Mảnh Hồn/Ngọc chưa nhặt; ẩn trên mobile hẹp `< 900px`.
2. **Live Title Screen (`data-testid="v7-title-screen"`):** phủ kính mờ trên cảnh 3D live; hỗ trợ `Bắt Đầu / Tiếp Tục`, `Hành Trình Mới`, `Enter`/`Space`; tự ẩn khi debug API được gọi để không phá E2E cũ.
3. **Màn Kết Phần 1 (`data-testid="v7-victory-modal"`):** tổng kết `%`, thời gian, Boss `3/3`, Mảnh Hồn, Bia Ký Ức, Ngọc Cổ Ngữ + nút `Tiếp Tục Khám Phá` & `Xuất File Lưu Cho Phần 2 (.json)`.
4. **Dịch chuyển nhanh đủ cả 5 vùng** trong Modal `[Tab]`.

## Business Rules
Toàn bộ DOM tạo XSS-safe (`createElement` + `textContent`). Zero external libraries.

## Permissions
Không yêu cầu quyền mới.

## Integrations
Kết nối `saveSystem.ts`, `oriWorldRenderer.ts`, `v4ExplorationController.ts`.

## Non Functional Requirements
`0` lỗi console/pageerror/WebGL, `0` tràn lề mobile `844×390`, tương thích 100% với 4 bài E2E cũ.

## Acceptance Criteria
- **AC-1:** Live Title Screen hiển thị đẹp khi tải trang mới, đóng mượt khi nhấn Bắt Đầu.
- **AC-2:** Live Minimap cập nhật real-time đúng vị trí hero, Đền, Cổng, Boss và dấu `?`.
- **AC-3:** Màn Kết Phần 1 mở khi `part1_victory` và cho phép tải JSON save Phần 2.
- **AC-4:** E2E `5/5 PASS`, chụp & soi trực quan đủ 4 ảnh cuối (`title_screen`, `sanctum_minimap`, `final_boss_p3`, `part1_victory`).

## Out Of Scope
Backend cloud save, multiplayer.
