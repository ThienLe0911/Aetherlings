> Status: Approved (2026-12-30 — Tự duyệt theo ủy quyền Chủ dự án)

# Spec — Lát 3 (V7.4): Nâng Tầm Chiến Đấu, Đầm Lầy Sương Độc (Boss #2) & Tháp Rễ Chọc Trời

## Goal
Nâng cấp chiều sâu chiến đấu & khám phá cốt lõi của Aetherlings (tử trận thật + hồi sinh tại Đền Trăng, Linh Lực + hồi máu `[H]`, phá giáp/choáng Boss khuyến khích đổi dạng `[1] ↔ [2]`, telegraph đỏ, nhạc Boss động, hạt Tinh Hoa bay hút nam châm, 4 Ngọc Cổ Ngữ lắp ghép, bẫy địa hình & bệ đá sụp), đồng thời mở rộng thế giới lên **4/5 vùng liên thông** gồm **Vùng 3: Đầm Lầy Sương Độc** (`Boss #2 Ảnh Sói Nguyên Thủy` → kỹ năng **`spirit_slam`**) và **Vùng 4: Tháp Rễ Chọc Trời** (`Điện Sao Trời` → kỹ năng **`star_flare`**).

## Business Context
Theo đánh giá trải nghiệm sau Lát 2, game đã mượt và đẹp nhưng cần thêm rủi ro sinh tử, nhịp điệu chiến đấu Boss rõ rệt, vòng lặp thưởng hấp dẫn (Relics + Essence Orbs) và 2 vùng mới với cảm giác địa hình hoàn toàn khác nhau để đạt đẳng cấp *Ori / Hollow Knight*.

## User Stories
- Là người chơi, tôi muốn cảm nhận áp lực thật khi đánh Boss (có thể tử trận và hồi sinh tại Đền Trăng, tích Linh Lực để tự hồi máu `[H]` hoặc tung `Quang Cầu [R]`).
- Là người chơi, tôi muốn luân phiên `[1] Nguyệt Linh` (né & tích đòn) và `[2] Hộ Vệ Rừng` (phá giáp cực nhanh) để đánh quỳ choáng Boss.
- Là người chơi, tôi muốn sưu tầm và lắp ghép Ngọc Cổ Ngữ tại Modal `[Tab]` để tự định hình lối chơi.
- Là người chơi, tôi muốn vượt bẫy sương độc, bệ đá sụp, chinh phục Boss #2 Ảnh Sói Nguyên Thủy và leo lên đỉnh Tháp Rễ Chọc Trời giữa tầng sao đêm.

## Functional Requirements
1. **Tử trận thật, Hồi sinh Đền Trăng & Linh Lực `[H]`:** Bỏ sàn bất tử `12 HP`; `hp <= 0` kích hoạt `deathRespawnTimer` rồi hồi sinh tại `activeShrineId` (reset Boss chưa hạ). Đánh trúng quái tích `soul` (`0..100`); `[H]` tiêu `30` Linh Lực hồi `+35%` Max HP.
2. **Phá Giáp/Choáng Boss, Telegraph Đỏ & Hạt Tinh Hoa:** Boss #1 & #2 có thanh `poise/maxPoise`; `[2] Hộ Vệ Rừng` phá giáp `2.4x` `[1] Nguyệt Linh`. Vỡ giáp → Boss choáng `2.6s` (nhận `1.5x` sát thương). Quái/Boss nháy telegraph đỏ khi `windup`. Hạ quái bung hạt Tinh Hoa bay nam châm hút về nhân vật.
3. **4 Ngọc Cổ Ngữ (Relics — lắp tối đa 2):** `relic_vampire_petal`, `relic_shadow_burst`, `relic_long_blade`, `relic_iron_bark` giấu khắp 4 vùng, lắp/tháo trực tiếp trong Modal `[Tab]`, lưu trong `V7SaveData`.
4. **Vùng 3 — Đầm Lầy Sương Độc (`misty_marsh`):** Hồ sương độc (`toxic_pool`), bẫy gai (`thorn_bed`), 4 bệ đá sụp (`crumble`), quái mới `mist_wraith`, 2 Đền, 3 Mảnh Hồn (`9/12`), 3 Bia Ký Ức (`9/15`), 3 Ấn Sương.
5. **Boss #2 — Ảnh Sói Nguyên Thủy (`boss_primal_wolf`, `680 HP`, 2 Pha):** Mở khóa kỹ năng #4 **`spirit_slam` (`↓ + J` trên không)** và lối sang Vùng 4 `skyroot_spire`, thưởng `+180 ✦`.
6. **Vùng 4 — Tháp Rễ Chọc Trời (`skyroot_spire`):** Hành trình leo dọc tầng mây đêm sao với 3 cột gió, 5 bệ sụp, 2 bẫy gai, 2 Đền, 3 Mảnh Hồn (`12/12`), 3 Bia Ký Ức (`12/15`), 3 Ấn Trời, và **Điện Sao Trời** mở khóa kỹ năng #5 **`star_flare` (`[R]`)** + mở khóa `elderwood_sanctum` cho Lát 4.
7. **Nhạc Boss động & Đồ họa 4 vùng:** `ForestAudioEngine.setBossBattle(active)` chuyển nhạc dồn dập khi đấu Boss; theme riêng cho Vùng 3 (ngọc-hổ phách sương mù) và Vùng 4 (đêm sao chàm-vàng).

## Business Rules
- Bảo toàn 100% hành vi của `ancient_canopy` và `fungal_caverns` (204 unit tests cũ xanh).
- `src/v4/domain/**` thuần TypeScript (không DOM/Three.js).
- Toàn bộ UI XSS-safe (`createElement` + `textContent`).
- Giữ đúng 2 dạng đã chốt (`Nguyệt Linh [1]` & `Hộ Vệ Rừng [2]`).

## Permissions
Không yêu cầu quyền mới. Save cục bộ (`aetherlings_v7_save_v2`).

## Integrations
- `src/v4/domain/saveSystem.ts` (`schemaVersion: 2`, tương thích save cũ thiếu `collectedRelics`/`equippedRelics`).
- `src/v4/engine/forestAudio.ts` & `src/v4/engine/oriWorldRenderer.ts`.

## Non Functional Requirements
- Mobile `844×390` `0` tràn lề, các nút cảm ứng ≥ 48px.
- `0` lỗi console/pageerror/WebGL.

## Acceptance Criteria
- **AC-1:** `hp` có thể về `0`, tự hồi sinh tại Đền Trăng và reset Boss; đánh trúng tích Linh Lực, `[H]` hồi `+35%` Max HP.
- **AC-2:** Phá giáp Boss bằng `[2]` nhanh hơn `[1]`, vỡ giáp gây choáng `2.6s` + `1.5x` sát thương; quái/Boss có telegraph đỏ; hạ quái bung `essenceOrbs`.
- **AC-3:** 4 Ngọc Cổ Ngữ có thể nhặt, lắp tối đa 2 viên, phát huy đúng hiệu ứng và lưu bền vững qua reload.
- **AC-4:** `misty_marsh` có bẫy `toxic_pool`, `thorn_bed`, bệ `crumble`, quái `mist_wraith`, 2 Đền, 3 Mảnh Hồn, 3 Ấn, 3 Bia.
- **AC-5:** Hạ `boss_primal_wolf` thưởng `+180` Tinh Hoa, mở `spirit_slam` (`↓ + J` trên không) và `skyroot_spire`.
- **AC-6:** `skyroot_spire` hoàn tất `12/12` Mảnh Hồn, Điện Sao Trời mở `star_flare` (`[R]`) và `elderwood_sanctum`.
- **AC-7:** `setBossBattle` + mood 4 vùng chạy an toàn headless; E2E chụp đủ 4 ảnh mới, `0` lỗi console, `0` tràn lề mobile.

## Out Of Scope
Vùng 5 `elderwood_sanctum`, Boss Cuối #3 (3 pha), Minimap địa hình, Title Screen live & Cổng Biển Sương (thuộc Lát 4–5).
