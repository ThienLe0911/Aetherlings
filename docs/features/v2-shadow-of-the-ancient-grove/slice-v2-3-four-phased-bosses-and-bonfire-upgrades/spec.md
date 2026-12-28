> Status: Validated (2026-12-28)

# Spec Lát V2-3 — 4 Boss 2 Giai Đoạn & Lửa Trại Nâng Cấp (Bonfire Upgrades)

## Goal
Hoàn thiện 4 Boss cuối chương có chuyển pha (`HP <= 50%`) kèm khiên cổ ngữ và hệ thống Lửa Trại nâng cấp 5 chỉ số bằng Tinh Hoa Ánh Sáng.

## Business Context
Dẫn chiếu [Spec Mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/v2-shadow-of-the-ancient-grove/spec.md).

## User Stories
- Là người chơi, tôi muốn mỗi chương khép lại bằng một trận Boss kịch tính chuyển sang Giai đoạn 2 đầy uy lực và cần phối hợp đổi dạng (ví dụ Knight *Cross-Slash*) để phá khiên.
- Là người chơi, tôi muốn tiêu Tinh Hoa Ánh Sáng ở Lửa Trại để nâng cấp vĩnh viễn sức đánh, máu, số bình hồi, hồi chiêu và tinh thông cả 3 dạng.

## Functional Requirements
- **FR-1:** 4 Boss (`stag_lord`, `spore_sovereign`, `runic_colossus`, `aetherion_reborn`) tăng tiến HP/ATK/Shield qua 4 chương.
- **FR-2:** Khi Boss giảm `HP <= 50%` lần đầu: kích hoạt `phase = 2`, dựng khiên cổ ngữ `phase2Shield`, tăng tốc & ATK, phát sóng `boss_nova` và event `boss_phase2`.
- **FR-3:** Phá khiên Boss về `0` khiến Boss `stagger` (choáng) `1.6s` và phát event `shield_break`.
- **FR-4:** Lửa Trại cho phép nâng cấp 5 nhánh: `atkLevel` (max 8), `hpLevel` (max 8), `potionLevel` (max 4), `cdrLevel` (max 6), `formMasteryLevel` (max 6), trừ đúng chi phí Tinh Hoa và từ chối khi thiếu hoặc đạt cấp tối đa.

## Business Rules
- Chỉ chuyển pha 1 lần mỗi trận Boss (`phaseTransitioned = true`).
- Chi phí nâng cấp tăng tuyến tính theo cấp.

## Permissions
Không áp dụng.

## Integrations
`src/v2/domain/bosses.ts`, `src/v2/domain/bonfireUpgrades.ts`, `combatSim.ts`, `bonfireModal.ts`.

## Non Functional Requirements
Tất cả hàm nâng cấp thuần immutable để tránh lỗi trạng thái SaveDataV2.

## Acceptance Criteria
- **AC-1:** 4 Boss đủ thông số và chỉ số chương sau cao hơn chương trước.
- **AC-2:** Đánh Boss xuống `<= 50%` HP kích hoạt đúng 1 lần `phase = 2`, cấp khiên cổ ngữ, phát event `boss_phase2`.
- **AC-3:** Phá vỡ khiên Boss gây choáng `stagger` và phát event `shield_break`.
- **AC-4:** Mua nâng cấp Lửa Trại thành công trừ Tinh Hoa & tăng chỉ số chiến đấu; từ chối khi thiếu Tinh Hoa hoặc chạm `maxLevel`.

## Out Of Scope
UI Lửa Trại & lưu trữ (V2-4).
