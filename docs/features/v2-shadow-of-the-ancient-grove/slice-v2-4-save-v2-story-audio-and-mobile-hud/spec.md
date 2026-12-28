> Status: Validated (2026-12-28)

# Spec Lát V2-4 — SaveDataV2, Âm Thanh WebAudio, Song Ngữ VI/EN, Mobile HUD & Controller

## Goal
Hoàn thiện lớp lưu trữ `SaveDataV2` (chống dữ liệu hỏng, xuất/nhập JSON), âm thanh tổng hợp WebAudio hợp không khí rừng cổ u tối, song ngữ VI/EN đối xứng 100%, bộ UI XSS-safe hỗ trợ cả Desktop và Mobile (`>= 48×48px`), và `V2GameController` kết nối vòng lặp `requestAnimationFrame` với `ThreeWorldRenderer`.

## Business Context
Dẫn chiếu [Spec Mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/v2-shadow-of-the-ancient-grove/spec.md).

## User Stories
- Là người chơi, tôi muốn tiến độ vượt ải, Tinh Hoa, cấp nâng cấp Lửa Trại và dạng nhân vật ưa thích được lưu tự động để tiếp tục bất kỳ lúc nào (hoặc xuất/nhập file JSON).
- Là người chơi trên điện thoại, tôi muốn joystick ảo và các nút Đánh/Lướt/Kỹ năng/Đổi dạng to rõ (`>= 48×48px`), không bị tràn màn hình dọc hoặc ngang.
- Là người chơi, tôi muốn chuyển đổi giữa tiếng Việt và tiếng Anh, bật/tắt âm thanh và Bloom mượt mà.

## Functional Requirements
- **FR-1:** `saveV2.ts` lưu/đọc `localStorage` tại key `aetherlings_v2_save_v1`, có hàm validate chặt chẽ từ chối JSON hỏng/sai schema, hỗ trợ export/import JSON.
- **FR-2:** `vi.json` và `en.json` đối xứng key 100%, không thiếu bất kỳ nhãn UI, tên ải, tên boss, câu chuyện chương nào.
- **FR-3:** `audioV2.ts` tổng hợp hiệu ứng chém, lướt, đổi dạng, trúng đòn, phá khiên, chuyển pha boss, qua ải, hồi máu và nhạc nền ambient u tối nhẹ (chỉ bật sau tương tác người dùng).
- **FR-4:** UI DOM hoàn toàn XSS-safe (`createElement` + `textContent`): Title Overlay, Action HUD (HP, Potions, Form switcher A/B/C, Boss bar, Skills cooldown), Mobile virtual joystick & action cluster (`>= 48×48px`), Bonfire Upgrade modal, Stage Select modal, Story Banner, Settings modal (VI/EN, Audio, Bloom, Export/Import Save), Victory/Defeat modal.
- **FR-5:** `main.ts` và `index.html` khởi chạy `V2GameController` cùng hook `window.__AETHERLINGS_V2_DEBUG__` phục vụ kiểm thử E2E mà không lộ bí mật.

## Business Rules
- Không ghi đè save V1 (`aetherlings_save_v1`).
- Không dùng `innerHTML` với dữ liệu người dùng hoặc dữ liệu động.

## Permissions
Người chơi toàn quyền xuất/nhập/đặt lại save cục bộ.

## Integrations
`ThreeWorldRenderer`, `combatSim`, `localStorage`, WebAudio API.

## Non Functional Requirements
- Mọi nút cảm ứng `>= 48×48px`.
- Không tràn ngang (`scrollWidth <= innerWidth`) ở `390×844` và `844×390`.

## Acceptance Criteria
- **AC-1:** `SaveDataV2` serialize/deserialize hợp lệ, từ chối JSON hỏng/thiếu trường/version sai, export/import bảo toàn đủ tiến độ.
- **AC-2:** `vi.json` và `en.json` có đúng cùng tập key (100% đối xứng) và không có chuỗi rỗng.
- **AC-3:** `applyStageClearToSave` mở khóa ải tiếp theo, cộng Tinh Hoa và đánh dấu `victory = true` khi qua ải `4-3`.
- **AC-4:** UI hoàn toàn không dùng `innerHTML` động và đạt chuẩn kích thước chạm mobile `>= 48×48px`.

## Out Of Scope
Kiểm chứng E2E và deploy thực tế (Lát V2-5).
