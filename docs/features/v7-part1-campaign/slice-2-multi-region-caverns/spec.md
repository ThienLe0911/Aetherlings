> Status: Approved (2026-12-30 — Tự duyệt theo ủy quyền Chủ dự án)

# Spec — Lát 2: Engine Đa Vùng, Hang Nấm Phát Quang, Quái Mới & Boss #1 Hộ Vệ Rễ Gai

## Goal
Xây dựng kiến trúc chuyển vùng liền mạch (`ancient_canopy` ↔ `fungal_caverns`), hoàn thiện **Vùng 2: Hang Nấm Phát Quang**, bổ sung 2 chủng quái mới (`spore_stalker`, `cavern_bat`), **Boss #1 nhiều pha: Hộ Vệ Rễ Gai (`520 HP`)** và mở khóa kỹ năng cổ ngữ thứ 3 **`shadow_dash` (Lướt Bóng Xuyên Gai)** làm nền móng mở rộng Phần 1 (>1 giờ chơi).

## Business Context
Tiếp nối Lát 1 (V7.2.1 đã khóa 2 dạng nhân vật đã duyệt, hoàn thiện vật lý nhảy, camera chống chóng mặt và vệt chém 1:1). Lát 2 đưa người chơi bước ra khỏi khu rừng đầu tiên sang vùng sinh thái ngầm phát quang hoàn toàn mới với nhịp chiến đấu và phần thưởng Boss rõ rệt.

## User Stories
- Là người chơi, tôi muốn đi qua Cổng Hang Nấm Phát Quang (sau khi mở Cổng Cổ Ngữ ở Rừng Cổ) hoặc dịch chuyển nhanh qua Bản Đồ `[Tab]` để sang vùng mới mà không mất tiến trình.
- Là người chơi, tôi muốn đối mặt quái bắn bào tử tầm trung và dơi bay lượn, khám phá 3 Mảnh Hồn và 3 Bia Ký Ức mới.
- Là người chơi, tôi muốn chiến đấu với Boss **Hộ Vệ Rễ Gai** 2 pha có thanh máu riêng, hạ Boss để mở khóa kỹ năng **Lướt Bóng Xuyên Gai (`shadow_dash`)** và mở lối sang Vùng 3.

## Functional Requirements
1. **Engine chuyển vùng liền mạch (`regionCatalog.ts` + `explorationSim.ts`):**
   - `V4RegionPortal` liên kết `ancient_canopy` (`x = 43.4`, yêu cầu `gateState === 'open'`) ↔ `fungal_caverns` (`x = -42.2`).
   - `createRegionStateFromSave(save, targetRegion, spawnX?)` bảo toàn toàn bộ `essence`, `upgrades`, `collectedShards`, `collectedSeals`, `discoveredLore`, `brokenWalls`, `discoveredShrines`, `defeatedBosses`, `unlockedAbilities`, `unlockedRegions`.
   - `OriWorldRenderer.rebuildRegion(state)` thay đổi toàn bộ môi trường trong `regionGroup`, giữ nguyên hero GLB rigs, composer và WebGL context.
2. **Vùng 2 — Hang Nấm Phát Quang (`fungal_caverns`):**
   - Bản đồ 90m (`-44..+46`), 2 vực bào tử sâu (`y = -4.5m`), chuỗi Nấm Bật, 4 trụ leo rêu, 2 cột khí nâng, tường pha lê/gai phá bằng `Hộ Vệ Rừng [2]`.
   - 2 Đền Trăng: `Đền Cửa Hang` (`x = -39.5`) và `Đền Bào Tử Cổ` (`x = 22.0`).
   - 3 Mảnh Linh Hồn (`shard_c2_chasm`, `shard_c2_canopy`, `shard_c2_vault`) → `6/12`.
   - 3 Ấn Hang Nấm (`seal_c2_1..3`) mở Cổng Đấu Trường Boss tại `x = 27.0` (`pedestalX = 24.5`).
   - 3 Bia Ký Ức (`lore_c2_1..3`) → `6/15`.
   - Cổng `portal_c2_to_c3` (`x = 44.0`) dẫn sang `misty_marsh` (khóa cho tới khi hạ Boss #1, gắn cờ `implemented: false` chờ Lát 3).
3. **2 chủng quái mới:**
   - `spore_stalker`: đứng rùng mình (`windup` `0.65s`) và bắn đạn `enemy_spore` về phía người chơi ở tầm `3.5..11.5m`.
   - `cavern_bat`: bay lượn hình sin quanh `baseY`, phát hiện người chơi `< 9.5m` sẽ gồng rồi lao chéo tấn công và bay trở lại trên cao.
4. **Boss #1 — Hộ Vệ Rễ Gai (2 Pha):**
   - `boss_root_warden`, `520 HP`, `scale = 2.05`, đấu trường Đông (`x = 28..44`).
   - Pha 1 (`100%–50%`): lao húc + bắn 2 sóng bào tử.
   - Pha 2 (`≤ 50%`): tăng tốc, phát sự kiện `boss_phase2`, bắn **3 cầu bào tử tỏa quạt**.
   - Thanh máu Boss chuyên biệt trên HUD (`data-testid="v7-boss-hud"`) hiển thị tên và badge `PHA I / PHA II`.
5. **Kỹ năng #3 `shadow_dash` (Lướt Bóng Xuyên Gai):**
   - Hạ `boss_root_warden` thưởng `+140 ✦ Tinh Hoa`, ghi `defeatedBosses`, mở khóa vùng `misty_marsh`, và mở khóa `shadow_dash`.
   - Khi có `shadow_dash`: lướt nhanh hơn (`×1.24`), thời gian dài hơn (`0.28s`), bất tử xuyên suốt pha lướt (`iframeTimer = 0.42s`), và gây sát thương bóng tối (`22 + bonusAtk`) lên quái bị lướt qua.
6. **Âm thanh, hình ảnh & Modal Bản Đồ:**
   - `ForestAudioEngine.setRegionMood(regionId)` đổi hợp âm chill từ D Dorian sang C Minor 9th / Abmaj9 cho Hang Nấm.
   - Modal `[Tab]` cho phép bấm **`Dịch Chuyển`** giữa các vùng đã mở khóa và hiển thị danh sách **Kỹ Năng Cổ Ngữ**.

## Business Rules
- Giữ nguyên 100% hành vi và tọa độ `ancient_canopy` để bảo đảm 198 unit test cũ xanh.
- `src/v4/domain/**` thuần TypeScript (không DOM/Three.js).
- Toàn bộ UI mới XSS-safe (`createElement` + `textContent`).
- Chỉ giữ đúng 2 dạng nhân vật đã duyệt: `Nguyệt Linh [1]` và `Hộ Vệ Rừng [2]`.

## Permissions
Không yêu cầu quyền mới hay đăng nhập. Save lưu cục bộ (`aetherlings_v7_save_v2`).

## Integrations
- `src/v4/domain/saveSystem.ts` (`schemaVersion: 2`).
- `src/v4/engine/forestAudio.ts` (Web Audio procedural mood).
- `src/v4/engine/oriWorldRenderer.ts` (Three.js + GLB rigs reused across regions).

## Non Functional Requirements
- Chuyển vùng qua `rebuildRegion()` mượt mà, không mất WebGL context, không rò rỉ tài nguyên GPU.
- Boss HUD hiển thị gọn, không che nhân vật, responsive `0` tràn lề trên mobile `844×390`.
- `0` lỗi console/pageerror.

## Acceptance Criteria
- **AC-1:** Chuyển vùng `ancient_canopy` ↔ `fungal_caverns` qua cổng hoặc Modal `[Tab]` giữ nguyên toàn bộ save state (`essence`, `upgrades`, `shards`, `lore`, `bosses`, `abilities`).
- **AC-2:** `fungal_caverns` có đủ 2 Đền, 3 Mảnh Hồn mới, 3 Ấn, 3 Bia Ký Ức, 2 vực sâu `y = -4.5m`, tường pha lê phá bởi `knight`.
- **AC-3:** `spore_stalker` bắn đạn `enemy_spore`; `cavern_bat` bay lượn trên không và lao xuống khi tiếp cận.
- **AC-4:** `boss_root_warden` kích hoạt trong đấu trường, hiện thanh máu Boss trên HUD, chuyển sang Pha 2 khi HP ≤ 50% và bắn 3 tia tỏa quạt.
- **AC-5:** Hạ Boss rơi `+140` Tinh Hoa, mở khóa `shadow_dash` + `misty_marsh`; `shadow_dash` gây sát thương bóng tối xuyên quái và miễn nhiễm đạn trong lúc lướt.
- **AC-6:** Bảng màu Hang Nấm, âm thanh mood mới, nút dịch chuyển nhanh trên Modal `[Tab]`, 0 lỗi console/WebGL, 0 tràn lề mobile.

## Out Of Scope
Vùng 3 `misty_marsh`, Vùng 4 `skyroot_spire`, Vùng 5 `elderwood_sanctum` (thuộc Lát 3–4).
