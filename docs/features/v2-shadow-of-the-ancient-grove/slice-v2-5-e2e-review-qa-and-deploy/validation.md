# Validation — Lát V2-5: E2E, Visual Checks, Review/QA & Auto-Deploy

| Mã ca | AC | Điều kiện / Input | Kết quả mong đợi | Loại | Trạng thái |
|---|---|---|---|---|---|
| TC-V2-5-01 | AC-1 | Chạy E2E Desktop `1280×720` từ Title → 1-1 → Form A/B/C → Combat → Portal → Bonfire → Boss 1-3 Phase 2 | Pass 100%, 0 pageerror/console error | E2E | PASS |
| TC-V2-5-02 | AC-2 | Kiểm tra trực quan ảnh chụp Title, Form A/B/C, Boss P2, Bonfire, Mobile | Canvas sống động, rõ nét, không màn đen, HUD đọc rõ | Kiểm tay / Visual | PASS |
| TC-V2-5-03 | AC-3 | Sau khi qua ải 1-1 và mua nâng cấp, tải lại trang | Nút Tiếp Tục xuất hiện và SaveDataV2 giữ nguyên Tinh Hoa / unlockedStages | E2E | PASS |
| TC-V2-5-04 | AC-4 | Reviewer & QA độc lập chạy kiểm tra biên | Không còn BLOCKER/HIGH/MEDIUM | QA / Review | PASS |
| TC-V2-5-05 | AC-5 | Push `origin main` và kiểm tra Pages | Actions xanh và `https://thienle0911.github.io/Aetherlings/` trả HTTP 200 | Deploy | PASS |
