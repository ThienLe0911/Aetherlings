> Status: Approved (2026-12-31)

# Spec: V8.0 — Fun & Depth Overhaul (Aetherlings)

## Goal
Nâng cấp trải nghiệm chơi của Aetherlings Phần 1 từ mượt nhưng đơn điệu lên chiều sâu hành động–khám phá thực thụ theo tinh thần Ori / Hollow Knight: cơ chế chiến đấu có kỹ năng (Bash phản đạn, Pogo, Perfect Dash Counter, Combo Rank, tiến hóa vũ khí), 3 Boss có hình thái & chiêu thức độc bản, 5 bối cảnh sinh thái vẽ tay khác biệt, thế giới tương tác (bệ di chuyển, tường nứt bí mật, rương báu, đấu trường khóa cổng) và NPC sống động Cụ Cú Cổ Ngữ với 3 nhiệm vụ phụ.

## Business Context
Sau khi phát hành V7.5 (đủ 5 vùng, 3 Boss, lưu game, minimap), chủ sở hữu đánh giá: "chơi tốt, game mượt, tuy nhiên trải nghiệm hơi chán". Nguyên nhân cốt lõi là 5 vùng dùng chung khung kiến trúc/nền, 3 Boss đều phóng to cùng mô hình sói, chiến đấu thiếu kỹ năng biểu đạt và thiếu bí mật/NPC tạo cảm xúc. V8.0 giải quyết triệt để cả 4 nhóm vấn đề trên mà không làm mất tính mượt, 2 dạng nhân vật đã duyệt (`Nguyệt Linh [1]`, `Hộ Vệ Rừng [2]`) và khả năng tương thích ngược của save V7.

## User Stories
- **US-1:** Là người chơi, tôi muốn dùng **Ori Bash** (`[F]` / Chuột phải) để bám đèn lồng trên không hoặc bật ngược đạn địch gấp 2.4x sát thương và phá vỡ tường gai/tường nứt.
- **US-2:** Là người chơi, tôi muốn thực hiện **Pogo Down-Slash** (`↓ + J` trên không) để bật liên hoàn trên quái, đèn Bash, bãi gai và rương báu, đồng thời vẫn dùng được **Spirit Slam** (`↓ + E` hoặc `↓ + J` khi xa mục tiêu sau khi mở khóa).
- **US-3:** Là người chơi, tôi muốn được thưởng khi né đúng lúc (**Perfect Dash Counter**: slow-mo `0.14s`, `+25` Linh Lực, xung kích, `+3` Combo), duy trì **Combo Meter (`D/C/B/A/S`, tối đa `+50%` Tinh Hoa)** và nhìn thấy đòn chém tiến hóa theo cấp `ATK`.
- **US-4:** Là người chơi, tôi muốn mỗi vùng đất có nền cảnh riêng biệt và đối đầu 3 Boss độc bản: **Nấm Mẫu Khổng Lồ** (gai rễ trồi mặt đất + bào tử lớn có thể Bash), **Ảnh Sói Nguyên Thủy** (bóng sói chéo sân), và **Thực Thể Nhật Thực** (chùm tia quét ngang + 3 pha), cùng quái **Hộ Vệ Giáp Đá** (`shield_beetle`).
- **US-5:** Là người chơi, tôi muốn khám phá bệ di chuyển, tường nứt giấu rương báu vật lý, đấu trường khóa cổng 2 wave và nói chuyện với **Cụ Cú Cổ Ngữ** (`[T]`) để nhận thưởng 3 nhiệm vụ phụ.

## Functional Requirements
- **FR-1 (Ori Bash):** `triggerV4Bash(state, moveX, moveY)` tìm mục tiêu gần nhất trong bán kính `4.6m` (ưu tiên đạn địch trước `bashLanterns`), đưa game vào slow-mo `0.12x` tối đa `0.55s` để ngắm hướng. Khi thả (`releaseV4Bash`, nhấn lại `[F]`/`Jump`/`Attack`, hoặc hết giờ): phóng hero theo hướng ngắm (`vx = dirX * 16.2`, `vy = max(9.5, dirY * 18.4)`), hồi double jump + dash; nếu là đạn địch thì đổi sang `kind = 'bashed_orb'`, bay ngược hướng, `damage = max(48, round(dmg * 2.4))`, gây `55` Poise lên Boss và phá vỡ tường gai/tường nứt.
- **FR-2 (Pogo & Spirit Slam):** Khi trên không nhấn `↓ + J`, nếu chưa mở `spirit_slam` hoặc có mục tiêu Pogo bên dưới (`wolves`, `bashLanterns`, `thorn_bed`, `chests` chưa mở trong `|dx| <= 2.35`, `-0.6 <= hero.y - target.y <= 2.55`), thực hiện `pogo` (`vy = 16.4`, hồi double jump + dash, xuyên khiên `shield_beetle`). Ngược lại (đã mở `spirit_slam`) hoặc nhấn `↓ + E`, kích hoạt `spirit_slam`.
- **FR-3 (Perfect Dash Counter, Combo & Weapon Evolution):** Dash tạo cửa sổ `0.16s` (`perfectDashWindow`). Nếu có đạn địch hoặc quái `windup`/`lunge` trong `3.2m` hoặc va chạm trong cửa sổ này, kích hoạt Perfect Counter (`hitStop = 0.14s`, `+25` Linh Lực, `+3` Combo, sóng `3.8m` gây `1.6x ATK` + `32` Poise). Combo `comboTimer = 3.8s`, mất khi hết giờ hoặc nhận sát thương. Rank: `2-4 D (+5%)`, `5-8 C (+15%)`, `9-13 B (+25%)`, `14-19 A (+35%)`, `20+ S (+50%)`. Cấp `upgrades.atk` (`0..4`) làm to & đổi màu vệt chém.
- **FR-4 (3 Boss Độc Bản & Shield Beetle):**
  - `boss_root_warden`: sprite vẽ tay Nấm Mẫu Khổng Lồ, bắn bào tử lớn chậm dễ Bash và gọi `groundTelegraphs` (gai rễ trồi mặt đất sau `0.75s`).
  - `boss_primal_wolf`: rig sói địa ngục kết hợp đòn `shadow_clone` lướt chéo sân.
  - `boss_elder_shade`: sprite vẽ tay Thực Thể Nhật Thực bay lơ lửng, bắn quạt tia 3/4/5 + gọi `eclipseBeams` quét ngang (`0.78s` cảnh báo).
  - `shield_beetle`: chặn đòn đánh thường `attack1/2/3` từ phía trước (`0` dmg, emit `shield_block`), nhận sát thương khi đánh sau lưng hoặc bằng `skill1`, `pogo`, `spirit_slam`, `shadow_dash`, `star_flare`, `bashed_orb`.
  - Hạ bất kỳ Boss nào kích hoạt `bossFinisherTimer = 0.95s` (slow-mo `0.22x` + camera zoom pulse).
- **FR-5 (Thế Giới Tương Tác & 5 Nền Cảnh Riêng):**
  - Vùng 2–5 dùng texture nền riêng vẽ bằng Canvas 2D trong `v8ArtPainter.ts` (`fungal_caverns`, `misty_marsh`, `skyroot_spire`, `elderwood_sanctum`). Vùng 1 giữ `bg_forest_wide.jpg`.
  - Bệ di chuyển (`moveAxis`, `moveRange`, `moveSpeed`, `movePhase`) chở hero đứng trên bệ đi theo mượt mà.
  - Tường nứt bí mật (`secretWalls`), rương báu vật lý (`chests` mở khi chạm hoặc đánh), đấu trường khóa cổng 2 wave (`combatArenas` tại vùng 2 & 3).
- **FR-6 (Cụ Cú Cổ Ngữ & 3 Side Quests):**
  - NPC `npc_owl_sage` đứng cạnh Đền đầu mỗi vùng, mở hộp thoại minh họa bằng `[T]` hoặc click nút gợi ý.
  - 3 nhiệm vụ: `quest_shards_3` (3 Mảnh Hồn → `+75 ✦`), `quest_slayer_8` (8 quái → `+90 ✦`), `quest_stagger_boss` (1 lần phá giáp Boss → `+120 ✦`).

## Business Rules
- Giữ nguyên 2 dạng anh hùng đã duyệt (`moonlit`, `knight`); tuyệt đối không thêm lại Phượng Linh.
- `src/v4/domain/**` thuần TypeScript, không import DOM hay Three.js.
- Toàn bộ UI (kể cả hộp thoại Cụ Cú Cổ Ngữ) render an toàn XSS bằng `createElement` + `textContent`.
- `V7SaveData` giữ `schemaVersion: 2`; mọi trường V8 mới là optional và mặc định an toàn khi đọc save cũ.
- Bảo toàn 100% tọa độ/index legacy trong `ancient_canopy` (`platforms[0..25]`, `climbWalls`, `bouncePads`, `updrafts`, `brambleWall`, `wolves[0..2]`, `sanctuaries`, `soulShards`, `seals`, `loreStones`).

## Permissions
- Toàn bộ tính năng chạy local client-side, lưu `localStorage`. Không có đăng nhập hoặc gọi API ngoài.

## Integrations
- `OriWorldRenderer` (Three.js + WebGL + EffectComposer) đọc trực tiếp state từ `explorationSim.ts`.
- `ForestAudioEngine` (Web Audio procedural SFX) nhận thêm sự kiện V8.
- GitHub Pages auto-deploy qua `.github/workflows/deploy-pages.yml`.

## Non Functional Requirements
- Không phát sinh lỗi TypeScript (`npx tsc --noEmit`), console error, WebGL error hoặc GPU texture leak khi gọi `rebuildRegion()`.
- Mobile landscape (`844×390`): `scrollWidth - innerWidth <= 1`, nút cảm ứng mới `BẬT` đạt tối thiểu `48×48px`.
- 215 unit test cũ và 5 E2E test cũ phải tiếp tục PASS 100%.

## Acceptance Criteria
- **AC-1:** Ori Bash bám đèn lồng & bật ngược đạn địch thành `bashed_orb` gây `>= 2.4x` sát thương, `55` Poise lên Boss và phá tường gai/tường nứt.
- **AC-2:** Pogo Down-Slash bật hero lên trên quái/đèn/gai/rương, hồi double jump & dash, xuyên khiên `shield_beetle`; vẫn giữ tương thích `spirit_slam` khi xa mục tiêu hoặc nhấn `↓ + E`.
- **AC-3:** Perfect Dash Counter kích hoạt slow-mo hitstop, `+25` Linh Lực, `+3` Combo, sóng sát thương `3.8m`; Combo Rank tính đúng hệ số thưởng Tinh Hoa (`D..S`); cấp `atk` cập nhật visual vệt chém.
- **AC-4:** 3 Boss độc bản có cơ chế riêng (`groundTelegraphs` ở Boss #1, `shadow_clone` ở Boss #2, `eclipseBeams` ở Boss #3), hạ Boss bật `bossFinisherTimer`; `shield_beetle` chặn đòn trước và thủng khi đánh sau/kỹ năng.
- **AC-5:** Bệ di chuyển chở hero mượt mà; tường nứt vỡ mở rương; rương báu tung `essenceOrbs` & cộng Tinh Hoa; đấu trường khóa cổng sinh đủ 2 wave rồi mở thưởng; 5 vùng có backdrop riêng.
- **AC-6:** NPC Cụ Cú Cổ Ngữ xuất hiện cả 5 vùng, tiến độ 3 nhiệm vụ đồng bộ qua `V7SaveData` (`schemaVersion: 2`), nhận thưởng cộng đúng Tinh Hoa và không nhân đôi.

## Out Of Scope
- Chưa mở khóa vùng Biển Sương (Chương II).
- Không thay đổi sang mô hình 3D mới tải từ ngoài (dùng sprite vẽ tay Canvas 2D chất lượng cao).
- Không thêm lại dạng Phượng Linh.
