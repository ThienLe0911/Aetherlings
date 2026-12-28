> Status: Validated (2026-12-28)

# Spec Lát V2-1 — Thế giới Rừng Cổ Three.js HD-2.5D & 3 Dạng Nhân Vật Ori (A/B/C)

## Goal
Xây dựng lõi mô phỏng hành động thời gian thực thuần TypeScript (`src/v2/domain/**`) và pipeline dựng hình **Three.js 2.5D Dark Enchanted Forest** kết hợp **HD-2.5D Painted Layered Rig** cho cả 3 dạng nhân vật Ori đã duyệt (`moonlit`, `fox`, `knight`), chuyển dạng tức thì và chiến đấu mượt.

## Business Context
Dẫn chiếu [Spec Mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/v2-shadow-of-the-ancient-grove/spec.md) và [ADR-006](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/decisions/006-v2-threejs-25d-action-ori-forms.md).

## User Stories
- Là người chơi, tôi muốn điều khiển nhân vật di chuyển tự do 360° trong khu rừng cổ 3D u tối có ánh trăng, sương mù, cây đung đưa, nước phát sáng và đom đóm.
- Là người chơi, tôi muốn chuyển đổi linh hoạt giữa 3 dạng A (*Pure Moonlit Spirit*), B (*Spirit Fox Wanderer*), C (*Grove Wisp Knight*) để thay đổi tốc độ, độ lướt, phòng thủ và kỹ năng ngay trong trận.
- Là người chơi, tôi muốn tung combo chém 3 đòn, lướt bất tử (i-frame), kỹ năng riêng của dạng (Skill 1), bùng nổ cổ ngữ (Skill 2), và thấy Wisp bắn tự động khi ở dạng A.

## Functional Requirements
- **FR-1:** Di chuyển 360° mượt theo vector chuẩn hóa, giới hạn biên đấu trường và đẩy ra khỏi các cột đá/vật cản tròn.
- **FR-2:** 3 dạng Ori `moonlit`, `fox`, `knight` với hệ số HP/ATK/DEF/SPD/Dash/ShieldBreak riêng và chuyển dạng có hồi chiêu `0.35s`, giữ nguyên tỉ lệ % HP hiện tại.
- **FR-3:** Combo 3 đòn chém thường (`hit 1 -> 2 -> 3` sát thương tăng dần, cửa sổ nối combo `0.65s`), chém theo hướng nhìn/aim hiện tại.
- **FR-4:** Lướt né (`Dash`) tạo `i-frames` (không nhận sát thương), tăng tốc theo hướng di chuyển/nhìn, hồi chiêu giảm khi ở dạng `fox`.
- **FR-5:** Skill 1 theo dạng: `moonlit` xoay *Acrobatic Slash* 360°; `fox` phóng *Crescent Wave* xuyên mục tiêu và lướt nhẹ; `knight` chém kép *Cross-Slash* phá khiên gấp `2.2x`. Skill 2 dùng chung: *Runic Burst* (sóng năng lượng cổ ngữ tròn gây sát thương & phá khiên lớn).
- **FR-6:** Ở dạng `moonlit`, tinh linh **Wisp Companion** tự bay quanh vai và bắn tia ánh sáng tự tìm mục tiêu gần nhất mỗi `1.6s`.
- **FR-7:** Engine `ThreeWorldRenderer` dựng sàn rừng rêu u tối, cây thông cổ 3D đung đưa, cột đá phát cổ ngữ, vũng nước phản chiếu ánh trăng, sương mù, `FogExp2`, đèn động lửa/nấm/nhân vật, `EffectComposer` + `UnrealBloomPass` vừa phải, dải chém ánh sáng 3D, bóng dư ảnh Dash và tự hạ cấp an toàn nếu WebGL bị giới hạn.

## Business Rules
- Áp dụng đầy đủ quy tắc dùng chung ở Spec Mẹ.
- `src/v2/domain/**` không được import DOM hoặc `three`.
- `fox` có quãng Dash dài hơn `moonlit` và hồi Dash nhanh hơn.
- `knight` phá khiên mạnh hơn `moonlit` và `fox`.
- Chuyển dạng trong lúc đang hồi `formSwitchCooldown > 0` sẽ bị bỏ qua.

## Permissions
Người chơi điều khiển trực tiếp; không có phân quyền nhiều tài khoản.

## Integrations
- `three` + `EffectComposer` + `RenderPass` + `UnrealBloomPass`.
- Texture hội họa thủ công chất lượng cao `512×512` (color + emissive) từ `src/v2/engine/paintedSprites.ts` (tự đóng gói trong code để tải nhanh cả desktop lẫn mobile subpath).

## Non Functional Requirements
- Mô phỏng cố định theo `dt` được clamp `<= 0.05s` để tránh xuyên tường khi tụt FPS/đổi tab.
- Giới hạn `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))`.
- Có fallback an toàn nếu WebGL context thất bại.

## Acceptance Criteria
- **AC-1:** Cả 3 dạng `moonlit`, `fox`, `knight` chuyển đổi hợp lệ (`switchForm`), giữ đúng tỉ lệ % HP và áp dụng hồi chiêu `0.35s`.
- **AC-2:** Di chuyển chuẩn hóa đường chéo (không nhanh hơn đi thẳng), kẹp đúng biên arena và không đi xuyên cột đá.
- **AC-3:** Combo 3 đòn tăng tiến sát thương (`hit 3 > hit 2 > hit 1`), tự reset về đòn 1 khi quá cửa sổ nối combo.
- **AC-4:** Dash kích hoạt `i-frames` miễn sát thương; `fox` Dash xa hơn và hồi chiêu ngắn hơn `moonlit`.
- **AC-5:** Skill 1 tạo đúng hiệu ứng theo dạng (`moonlit` 360° AoE, `fox` projectile xuyên mục tiêu, `knight` phá khiên cao) và Skill 2 *Runic Burst* hoạt động & tiêu hồi chiêu.
- **AC-6:** Dạng `moonlit` tự sinh đạn Wisp khi có quái trong tầm; dạng `fox`/`knight` không sinh đạn Wisp.
- **AC-7:** `ThreeWorldRenderer` dựng đầy đủ cảnh rừng cổ 3D + 3 rig hội họa A/B/C và không ném lỗi khi resize hay dispose.

## Out Of Scope
Sóng quái nhiều đợt/12 ải (V2-2), Boss 2 pha & Lửa trại (V2-3), UI & SaveV2 (V2-4).
