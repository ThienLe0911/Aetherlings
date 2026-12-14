# ADR 002: Kiến trúc Data-Driven JSON Configs, Song ngữ VI/EN và Save State tương thích tiến (Phần 1 → Phần 2)

- Status: Accepted
- Date: 2026-12-14
- Người đề xuất: PM / Agent (dựa trên trao đổi Discovery với Owner)

## Context
Owner yêu cầu:
1. Lưu lại đầy đủ cấu hình items, map, map-items, creatures, moves và cơ chế kịch bản thành các file cấu hình rõ ràng.
2. Hỗ trợ **Song ngữ Tiếng Việt / Tiếng Anh** chuyển đổi tức thì trong mục Cài đặt.
3. Lưu được state chơi trên cả máy tính và điện thoại.
4. Phần 1 có độ dài > 60 phút và phải **chừa sẵn cơ chế mở rộng cho các phiên bản cập nhật sau (Phần 2+)** mà người chơi không bị mất tiến trình cũ.

## Options

### Phương án A: Tách hoàn toàn Config JSON thuần + Từ điển i18n theo Key + Save Schema có `schemaVersion` & `expansionHooks`
- **Ưu điểm:**
  - Mọi file trong `src/data/*.json` chỉ chứa ID, thông số toán học, điều kiện kịch bản và `nameKey`/`descKey`; toàn bộ chuỗi hiển thị nằm ở `src/i18n/vi.json` và `src/i18n/en.json`. Đổi ngôn ngữ chỉ cần đổi biến `locale` hiện hành, không phải tải lại bản đồ hay trận đấu.
  - Dễ viết unit test kiểm chứng tính toàn vẹn dữ liệu (không thiếu key dịch, không trỏ sai ID vật phẩm/bản đồ/chiêu thức).
  - File Save lưu trong `LocalStorage` (gồm 1 slot Auto-save + 3 slot Manual) đồng thời xuất/nhập được dưới dạng file `.json` kèm hàm `migrateSaveData(raw)` nâng cấp tuần tự theo `schemaVersion` và giữ nguyên `expansionHooks` cho Phần 2.
- **Nhược điểm:** Cần viết bộ kiểm tra tính hợp lệ (validator) cho các file JSON và file Save nhập từ bên ngoài.

### Phương án B: Nhúng trực tiếp chuỗi văn bản và kịch bản vào các class TypeScript
- **Ưu điểm:** Viết nhanh ban đầu.
- **Nhược điểm:** Khó bảo trì khi mở rộng sang Phần 2, dễ sót bản dịch VI/EN, không đáp ứng yêu cầu tách file cấu hình thiết kế tường minh của Owner.

## Decision
*(Chờ Owner duyệt chuyển Status sang Accepted — Đề xuất chọn Phương án A).*

## Consequences
- Toàn bộ cấu hình game đặt tại `src/data/` tuân thủ đặc tả trong `docs/architecture/data-schemas.md`.
- Bộ test tự động bắt buộc có bài kiểm tra **Data & i18n Integrity Test** (đảm bảo 100% ID item, creature, move, map portal, dialogue key đều hợp lệ ở cả `vi` và `en`).
- Bộ `SaveManager` bắt buộc kiểm tra phiên bản, chống hỏng dữ liệu khi người dùng nhập file JSON không hợp lệ, và bảo toàn trường `expansionHooks` cho bản cập nhật sau.
