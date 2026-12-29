> Status: Approved (2026-12-29 — Ủy quyền bởi Chủ dự án)

# Spec — Lát 1: Khóa 2 Dạng Đã Chốt + Save/Load v2 + Đền Trăng + Mảnh Linh Hồn & Modal Bản Đồ/Nâng Cấp

## Goal
Hoàn tất việc gỡ **Phượng Linh (`fox`)**, khóa chặt 2 dạng **Nguyệt Linh `[1]`** & **Hộ Vệ Rừng `[2]`**, đồng thời xây nền tảng chiến dịch Phần 1 gồm **Save/Load `schemaVersion: 2`**, **2 Đền Trăng (Sanctuary Shrines)** hồi máu & lưu điểm, **3 Mảnh Linh Hồn ẩn** (tổng chiến dịch 12 mảnh), **Tinh Hoa (Essence)** rơi từ quái và **Modal Bản Đồ / Đền Nâng Cấp / Nhật Ký (`[Tab]`)**.

## Business Context
Dẫn chiếu [spec mẹ](../spec.md). Đây là lát nền bắt buộc để các lát 2–5 bổ sung vùng đất, kỹ năng và Boss mới mà không phá vỡ dữ liệu người chơi.

## User Stories
- Là người chơi, tôi chỉ thấy 2 dạng đã chốt (`Nguyệt Linh [1]`, `Hộ Vệ Rừng [2]`) cùng Wisp đi kèm gọn gàng.
- Là người chơi, khi đi qua Đền Trăng tôi được hồi đầy máu và lưu tiến trình; khi nhặt Mảnh Linh Hồn hoặc hạ Sói tôi nhận Tinh Hoa để nâng cấp chỉ số tại `[Tab]`.
- Là người chơi, khi reload trình duyệt mọi nâng cấp, Mảnh Linh Hồn, Tinh Hoa, Ấn, Bia và thời gian chơi đều được khôi phục nguyên vẹn.

## Functional Requirements
- **FR-1:** Gỡ bỏ `hero_phoenix_moonlit.glb`, nhánh `'fox'` trong toàn bộ `src/v4/**`, test và `ASSETS_CREDITS.md`.
- **FR-2:** Xây dựng `src/v4/domain/saveSystem.ts` (`V7_SAVE_SCHEMA = 2`, `V7_SAVE_KEY = 'aetherlings_v7_save_v2'`), `computeHeroBonuses`, `purchaseUpgrade`, `computeCompletionPercent`, `deserializeSave` chống hỏng JSON.
- **FR-3:** Thêm **2 Đền Trăng** (`sanctuary_brook` tại `x=-36, y=0`, `sanctuary_heart` tại `x=39.5, y=0`), **3 Mảnh Linh Hồn** ẩn trong Vùng 1 và cơ chế rơi **Tinh Hoa** (`+15` thường, `+35` alpha).
- **FR-4:** Render 3D Đền Trăng phát sáng & Mảnh Linh Hồn tinh thể xoay trên `oriWorldRenderer.ts`.
- **FR-5:** Modal **Bản Đồ / Nâng Cấp / Nhật Ký** (`[Tab]`, `[Esc]` đóng, tạm dừng sim khi mở), hiển thị 5 vùng Phần 1, Fast Travel tới Đền Trăng đã mở, mua 4 nâng cấp (`hp`, `atk`, `wisp`, `dash`), xuất file lưu `.json` và `Chơi Mới`.

## Business Rules
- Giá nâng cấp theo bậc: `[30, 60, 100, 150]` Tinh Hoa (tối đa cấp 4 mỗi nhánh).
- Mỗi bộ 3 Mảnh Linh Hồn tự động tăng `+20 Max HP` và `+4 ATK`.
- Dữ liệu lưu hỏng hoặc sai `schemaVersion` phải trả về bản mặc định an toàn.

## Permissions
Không áp dụng.

## Integrations
`localStorage`, `Three.js`, `ForestAudioEngine`.

## Non Functional Requirements
- Thanh HUD trên cùng giữ gọn 1 hàng trên mobile `844×390`, `0` tràn lề ngang.
- Toàn bộ modal dùng `createElement` + `textContent` (chống XSS 100%).

## Acceptance Criteria
- **AC-1:** Chỉ còn đúng 2 nút dạng (`v4-form-moonlit`, `v4-form-knight`); `v4-form-fox` không tồn tại và file `hero_phoenix_moonlit.glb` đã xóa.
- **AC-2:** `saveSystem` lưu/đọc chính xác, từ chối mua khi thiếu Tinh Hoa, không lỗi khi gặp JSON hỏng, tính đúng `computeCompletionPercent`.
- **AC-3:** Chạm Đền Trăng hồi đầy HP & phát sự kiện `sanctuary_rest`; chạm Mảnh Linh Hồn cộng đủ bonus; hạ Sói rơi Tinh Hoa.
- **AC-4:** Mở modal `[Tab]`, mua nâng cấp, đóng modal, `page.reload()` → dữ liệu Tinh Hoa & cấp nâng cấp giữ nguyên.
- **AC-5:** Desktop & Mobile `844×390` hiển thị sạch đẹp, `0` tràn lề, `0` lỗi console/WebGL.

## Out Of Scope
Vùng 2–5 thực tế, Boss mới, kỹ năng mới (thuộc các lát 2–4).
