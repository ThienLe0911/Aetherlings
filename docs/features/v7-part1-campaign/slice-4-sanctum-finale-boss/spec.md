> Status: Approved (2026-12-30 — Tự duyệt theo ủy quyền Chủ dự án)

# Spec — Lát 4 (V7.5): Thánh Địa Cội Nguồn & Boss Cuối 3 Pha Thực Thể Bóng Đêm Cổ Đại

## Goal
Hoàn thiện vùng thứ 5 và cuối cùng của Phần 1 (**`elderwood_sanctum` — Thánh Địa Cội Nguồn**), trận chiến **Boss Cuối 3 Pha (`boss_elder_shade` — Thực Thể Bóng Đêm Cổ Đại, `960 HP`)**, `15/15` Bia Ký Ức, và **Cổng Biển Sương** mở ra màn kết Phần 1 (`part1_victory`) sẵn sàng cho Phần 2.

## Business Context
Khép lại cung đường 5 vùng liên thông (`Rừng Cổ → Hang Nấm → Đầm Lầy → Tháp Rễ → Thánh Địa Cội Nguồn`), trao trọn vẹn cảm giác chinh phục cao trào bằng trận Boss 3 pha đổi màu nhật thực và xuất file lưu sẵn cho Phần 2.

## User Stories
- Là người chơi, tôi muốn bước qua Cổng Thánh Địa từ Tháp Rễ Chọc Trời vào không gian nhật thực vàng-đen huyền bí.
- Là người chơi, tôi muốn chinh phục Boss Cuối 3 Pha (tím-vàng → đỏ-cam → trắng-vàng nhật thực bắn 5 tia tỏa quạt).
- Là người chơi, tôi muốn bước qua Cổng Biển Sương sau chiến thắng để xem tổng kết Phần 1 và xuất file lưu mang sang Phần 2.

## Functional Requirements
1. **Vùng 5 — Thánh Địa Cội Nguồn (`elderwood_sanctum`, 90m):**
   - 2 Đền Trăng: `Đền Hầm Cổ Tự` (`x = -39.5`), `Đền Cội Nguồn` (`x = 22.0`).
   - 3 Bia Ký Ức cuối (`lore_c5_1..3` → `15/15`).
   - 3 Ấn Cội Nguồn (`seal_c5_1..3`) mở Cổng Ngai Bóng Tối (`gateX = 27.0`, `pedestalX = 24.5`).
   - Tường gai `bramble_c5_eclipse` (`x = 8.5`), bệ đá sụp, bẫy gai/độc, và quái tinh nhuệ.
2. **Boss Cuối #3 — `boss_elder_shade` (3 Pha, `960 HP`, `poise = 145`):**
   - Pha I (`100%–66%`): vòng hào quang tím-vàng, lao nặng + bắn sóng cổ ngữ.
   - Pha II (`66%–33%`): vòng đỏ-cam, tốc độ cao + 4 tia tỏa quạt.
   - Pha III (`≤ 33%`): **`PHA III`** nhật thực trắng-vàng, **5 tia tỏa quạt** + lao chớp nhoáng!
   - Hạ Boss thưởng `+300 ✦ Tinh Hoa`, 14 hạt Tinh Hoa vàng, ghi `defeatedBosses`, set `part1Completed = true`.
3. **Cổng Biển Sương (`portal_c5_to_part2`):** mở khóa khi `boss_elder_shade` đã bị hạ; chạm vào phát `{ type: 'part1_victory' }`.
4. **Audio & Renderer:** `SANCTUM_PROGRESSIONS` (C# Minor trang nghiêm), SFX `boss_phase3` & `part1_victory`, theme `elderwood_sanctum` nhật thực đen-vàng.

## Business Rules
- Bảo toàn 100% test của Vùng 1–4.
- `src/v4/domain/**` thuần TypeScript; UI XSS-safe.
- Giữ đúng 2 dạng đã chốt (`Nguyệt Linh [1]` & `Hộ Vệ Rừng [2]`).

## Permissions
Không yêu cầu quyền mới. Save cục bộ (`aetherlings_v7_save_v2`).

## Integrations
`saveSystem.ts` thêm `part1Completed: boolean` tương thích ngược với save cũ.

## Non Functional Requirements
`0` lỗi console/pageerror/WebGL, `0` tràn lề mobile `844×390`.

## Acceptance Criteria
- **AC-1:** Vùng 5 `elderwood_sanctum` có đủ 2 Đền, 3 Ấn, 3 Bia cuối (`15/15`), liên thông 2 chiều với `skyroot_spire`.
- **AC-2:** `boss_elder_shade` chuyển đủ `PHA I → PHA II → PHA III` (5 tia tỏa quạt ở Pha III), có Phá Giáp/Choáng.
- **AC-3:** Hạ Boss Cuối thưởng `+300` Tinh Hoa, set `part1Completed = true`, bước vào Cổng Biển Sương phát `part1_victory`.
- **AC-4:** `ForestAudioEngine` hỗ trợ mood `elderwood_sanctum` + SFX `boss_phase3` & `part1_victory` an toàn headless.

## Out Of Scope
Nội dung Phần 2 (Biển Sương).
