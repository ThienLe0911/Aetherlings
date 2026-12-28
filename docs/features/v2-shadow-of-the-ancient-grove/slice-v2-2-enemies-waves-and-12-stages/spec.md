> Status: Validated (2026-12-28)

# Spec Lát V2-2 — 4 Loài Quái AI, Sóng Quái & 4 Chương / 12 Ải

## Goal
Xây dựng toàn bộ chiến dịch 4 Chương / 12 Ải (`1-1`..`4-3`), 4 loài quái với vòng cảnh báo (telegraph), rơi Tinh Hoa Ánh Sáng / hồi máu và mở Cổng qua ải.

## Business Context
Dẫn chiếu [Spec Mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/v2-shadow-of-the-ancient-grove/spec.md).

## User Stories
- Là người chơi, tôi muốn chiến đấu qua nhiều đợt quái khác nhau trong 12 ải có bối cảnh (biome) và bố cục cột đá riêng.
- Là người chơi, tôi muốn đọc được vòng cảnh báo đòn quái để lướt né kịp thời và nhận Tinh Hoa khi hạ quái.

## Functional Requirements
- **FR-1:** `stages.config.json` định nghĩa đủ 12 ải (`1-1`..`4-3`) thuộc 4 biome: `moonlit_grove`, `spore_marsh`, `runic_ruins`, `aetherion_sanctum`.
- **FR-2:** 4 archetype quái: `stalker`, `spore`, `golem` (có khiên), `weaver` (có khiên + bắn tia đôi), có tăng sức mạnh theo chương.
- **FR-3:** Đánh sạch toàn bộ sóng quái trong ải sẽ mở Cổng Ánh Sáng ở phía bắc đấu trường; bước vào cổng hoàn thành ải và cộng thưởng `essenceReward`.

## Business Rules
- Áp dụng quy tắc dùng chung ở Spec Mẹ.
- Các đợt quái kế tiếp tự động sinh khi đợt trước sạch hoàn toàn.

## Permissions
Không áp dụng.

## Integrations
Tích hợp trực tiếp với `src/v2/domain/combatSim.ts` và `ThreeWorldRenderer`.

## Non Functional Requirements
Giữ tách biệt mềm giữa các quái (`separation`) để hình ảnh luôn rõ ràng, không đè chồng thành 1 cục.

## Acceptance Criteria
- **AC-1:** `stages.config.json` có đủ 12 ải (`1-1`..`4-3`) phủ 4 chương, 4 biome, 4 ải Boss (`1-3`, `2-3`, `3-3`, `4-3`).
- **AC-2:** Cả 4 loài quái (`stalker`, `spore`, `golem`, `weaver`) hoạt động AI đúng tầm đánh và `golem`/`weaver` có khiên khởi đầu.
- **AC-3:** Hạ hết quái đợt 1 sinh đợt 2; hạ hết đợt cuối mở Cổng (`portalActive = true`); bước vào cổng chuyển `phase = 'stage_clear'` và cộng `essenceReward`.

## Out Of Scope
Boss 2 pha & Lửa Trại (V2-3).
