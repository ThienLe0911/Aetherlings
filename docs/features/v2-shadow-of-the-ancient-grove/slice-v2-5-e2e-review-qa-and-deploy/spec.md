> Status: Validated (2026-12-28)

# Spec Lát V2-5 — Kiểm Chứng E2E Desktop/Mobile, Rà Soát Hình Ảnh, Review/QA Độc Lập & Triển Khai

## Goal
Kiểm chứng đầu-cuối (E2E) toàn bộ luồng chơi V2 trên trình duyệt Chromium thực tế (Desktop `1280×720`, Mobile `390×844` dọc & `844×390` ngang), kiểm tra hình ảnh trực tiếp của 3 dạng Ori A/B/C và Boss Phase 2, thực hiện Review & QA độc lập, sửa hết lỗi nghiêm trọng rồi đẩy tự động lên GitHub Pages.

## Business Context
Dẫn chiếu [Spec Mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/v2-shadow-of-the-ancient-grove/spec.md).

## User Stories
- Là Chủ dự án, tôi muốn mở link GitHub Pages và chơi ngay V2 mượt mà, không lỗi console, đồ họa đẹp sắc nét trên cả máy tính lẫn điện thoại.

## Functional Requirements
- **FR-1:** E2E xác minh Title → Start → Story Banner → Stage 1-1 → đổi 3 dạng `moonlit`/`fox`/`knight` → Slash/Dash/Skill 1/Skill 2 → dọn sóng quái → mở cổng → nâng cấp Lửa Trại → Boss `1-3` (*Hollow Stag-Lord*) Phase 2 + khiên cổ ngữ → persist `SaveDataV2` qua reload.
- **FR-2:** E2E Mobile xác minh `scrollWidth <= innerWidth`, nút chạm `>= 48×48px`, joystick và cụm nút hành động hiển thị đầy đủ trên cả `390×844` và `844×390`.
- **FR-3:** Rà soát bằng mắt tất cả ảnh chụp thực tế để bảo đảm không đen màn hình, nhân vật sáng nổi bật trên nền rừng cổ, HUD dễ đọc.
- **FR-4:** Subagent Reviewer (chỉ đọc) và QA (test biên) chạy độc lập.

## Business Rules
Chỉ đánh dấu `Validated` và đẩy `origin main` khi toàn bộ `typecheck`, `test`, `build`, `test:e2e` đều xanh và không còn BLOCKER/HIGH.

## Permissions
Chủ dự án đã ủy quyền tự sửa lỗi và tự đẩy lên `origin main` (GitHub Pages).

## Integrations
Playwright + Chromium, GitHub Actions `deploy-pages.yml`, GitHub Pages.

## Non Functional Requirements
`0` lỗi `pageerror` / `console.error` nghiêm trọng trong E2E.

## Acceptance Criteria
- **AC-1:** E2E Desktop & Mobile pass 100%, `0` console error / page error.
- **AC-2:** Cả 3 dạng A/B/C và Boss Phase 2 hiển thị rõ nét, không đen/lỗi canvas.
- **AC-3:** SaveDataV2 giữ nguyên tiến độ sau reload.
- **AC-4:** Review & QA độc lập hoàn tất, các lỗi BLOCKER/HIGH/MEDIUM đã được xử lý.
- **AC-5:** GitHub Actions `deploy-pages.yml` thành công và URL live trả `HTTP 200`.

## Out Of Scope
Chỉnh sửa thêm tính năng mới ngoài phạm vi V2.0.
