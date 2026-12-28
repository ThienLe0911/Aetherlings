# ADR 006: V2 Three.js 2.5D Dark Enchanted Forest & HD-2.5D Ori-Inspired Multi-Form Action RPG

- Status: Accepted (2026-12-28 — Đã được Chủ dự án duyệt và ủy quyền lựa chọn góc nhìn/triển khai)
- Date: 2026-12-28
- Người đề xuất: PM / Agent (theo yêu cầu chuyển đổi V2 từ Chủ dự án)
- Supersedes: ADR-004, ADR-005 (dành cho phiên bản V2; tài liệu và unit test V1 được lưu trữ nguyên vẹn)

## Context
Chủ dự án đánh giá cơ chế thu phục thú / đánh theo lượt / chăm đảo (V1) gây nhàm chán và yêu cầu chuyển đổi lớn sang:
- Game **vượt ải hành động thời gian thực (real-time stage-clear action combat)** điều khiển nhân vật chính tấn công, lướt né, tung kỹ năng và đánh quái/boss trong bối cảnh **rừng cổ u tối huyền bí (Dark Enchanted Forest)**.
- Đồ họa **2D chuyển động mượt nhưng sắc nét, mang hơi hướng 3D có ánh sáng thật, bloom dịu và chiều sâu**.
- **Nhân vật chính lấy cảm hứng từ Ori** đã được Chủ dự án duyệt toàn bộ cả 3 dạng **A (Pure Moonlit Spirit), B (Spirit Fox Wanderer), C (Grove Wisp Knight)** và yêu cầu **cho phép chuyển đổi linh hoạt cả 3 dạng** thay vì khóa cố định.
- Chơi mượt trên cả Desktop (`1280×720`) lẫn Mobile (`390×844` dọc & `844×390` ngang), lưu state `SaveDataV2`, thời lượng phá đảo > 1 giờ (4 Chương / 12 Ải / 4 Boss 2 giai đoạn), tự động deploy lên GitHub Pages qua subpath `./`.

## Options
1. **Option 1 (Đã chọn):** `Three.js` 3D WebGL Dark Enchanted Forest (`PerspectiveCamera` nghiêng ~44°, `FogExp2`, ánh trăng đổ bóng mềm, đèn lửa/nấm phát sáng động, `EffectComposer` + `UnrealBloomPass` tinh chỉnh gọn) kết hợp **HD-2.5D Painted Layered Rig** (texture hội họa độ phân giải cao `512×512` color + emissive + các lớp tai/khăn/đuôi/áo choàng/vũ khí chuyển động mượt và phản xạ ánh sáng 3D). Không cần Tripo 3D/Blender hay file GLB nặng.
2. **Option 2:** Full 3D rigged GLB models (cần Tripo 3D/Blender + dung lượng bundle lớn + rủi ro chậm trên mobile).
3. **Option 3:** Canvas2D thuần giả lập ánh sáng (không có chiều sâu 3D thật, khó đạt cảm giác không gian/bóng đổ/sương mù 3D mà Chủ dự án yêu cầu).

## Decision
Chọn **Option 1**:
- **Công nghệ dựng hình:** `three` + `@types/three` (WebGL2/WebGL1 + `EffectComposer` + `RenderPass` + `UnrealBloomPass`).
- **Góc nhìn (được Chủ dự án ủy quyền):** 2.5D nghiêng ~44° kiểu Hades × Ori, camera bám mượt theo nhân vật, nhìn rõ chiều sâu rừng cổ, tia sáng trăng, mặt nước phát sáng, vòng cảnh báo đòn quái và thao tác di chuyển 360° trực quan trên cả chuột/bàn phím và joystick cảm ứng mobile.
- **Đa dạng nhân vật (Forms A/B/C):** Chuyển dạng tức thì bằng phím `1`/`2`/`3`/`Q` hoặc chạm nút Form trên Mobile:
  - `moonlit` (A — Pure Moonlit Spirit): Cân bằng, **Spirit Blade** + **Wisp Companion** tự bắn tia sáng định hướng.
  - `fox` (B — Spirit Fox Wanderer): Nhanh nhất, **Dashing Lunge** xa & hồi nhanh, **Crescent Light-Blade**, Skill 1 bắn lưỡi liềm xuyên phá.
  - `knight` (C — Grove Wisp Knight): Giáp/phòng thủ & phá giáp cao nhất, **Runic Leaf-Cloak**, **Dual Light Daggers**, Skill 1 **Cross-Slash** chém chéo chữ X phá khiên Boss.
- **Kiến trúc sạch:** Toàn bộ logic mô phỏng chiến đấu, AI quái/boss, va chạm, sóng quái, nâng cấp lửa trại và `SaveDataV2` nằm trong `src/v2/domain/**` (TypeScript thuần 100%, không import DOM/Three.js) để Vitest kiểm chứng nhanh và ổn định. Lớp dựng hình Three.js và WebAudio nằm ở `src/v2/engine/**`. UI DOM XSS-safe (`createElement` + `textContent`) nằm ở `src/v2/ui/**`.
- **WebGL fallback an toàn:** Nếu môi trường headless/trình duyệt cũ gặp lỗi khởi tạo post-processing hoặc WebGL, renderer tự hạ cấp an toàn (tắt `EffectComposer` / dùng Canvas2D fallback) mà không làm treo game.

## Consequences
- Thêm 2 gói vào dự án: `three` (runtime) và `@types/three` (devDependency).
- V1 Playwright E2E cũ được lưu sang `tests/legacy-v1-e2e/`; V1 unit test giữ nguyên để đảm bảo không hồi quy.
- Toàn bộ URL tài nguyên tuân thủ `base: './'` để tương thích GitHub Pages (`/Aetherlings/`).
- Có thể mở rộng thêm chương/form/vũ khí ở bản V2.1+ chỉ bằng dữ liệu cấu hình JSON và texture lớp mới.
