> Status: Validated (2026-12-15)

# Spec Lát 10 — Ký Ức Giấc Ngủ Của Đảo, Ngày/Đêm & Trận Trùm 2 Pha (`slice-10-island-sleep-story-daynight-and-phased-bosses`)

- **Spec mẹ dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **ADR dẫn chiếu:** [005-island-caretaker-exploration-sanctuary.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/architecture/decisions/005-island-caretaker-exploration-sanctuary.md)

---

## 1. Goal
Hoàn thiện chiều sâu thế giới **Người Chăm Đảo** với:
1. **8 Mảnh Ký Ức *Giấc Ngủ Của Đảo*** (`memories.config.json` + `memory_echo` rải trên các vùng đất, tab Nhật Ký Ký Ức trong `CompanionMenuView` & kết thúc trong `VictoryModalView`).
2. **Chu kỳ Ngày / Chiều / Đêm & Thời tiết dịu nhẹ** (`worldClock.ts` + ánh sáng HD êm mắt & mưa nhẹ Zero-GC trên `WorldRenderer`, đồng hồ gọn `hud-clock`, không phạt giấc ngủ).
3. **Trận Trùm Đền Thờ 2 Pha** (`bossPhaseCount: 2` tương thích ngược cho 4 Thủ Hộ Đền Thờ: `Sylva`, `Marina`, `Volt`, `Aetherion`), tạo cao trào chiến thuật với Lá Chắn Pha 2 có thể phá bằng Action Command chuẩn hoặc Thanh Tẩy (`choosePurify()`).

---

## 2. Business Context & Scope

### Functional Requirements
- **FR-S10-01 (8 Mảnh Ký Ức *Giấc Ngủ Của Đảo* — `src/domain/memoryJournal.ts` & `src/data/memories.config.json`):**
  - Định nghĩa `8` ký ức (`mem_01`..`mem_08`) kể câu chuyện vì sao hòn đảo chìm vào giấc ngủ và vai trò Người Chăm Đảo.
  - Đặt `8` vật thể `type: 'memory_echo'` (gắn `memoryId`) lên 8 bản đồ trong `src/data/map-items.config.json` tại tọa độ hợp lệ, tiếp cận được.
  - Khi tương tác `memory_echo`, gọi `discoverMemory(state, memoryId)` (không ghi trùng) -> hiển thị thoại ký ức + lưu autosave; tab `'memories'` (`tab-memories`) trong `CompanionMenuView` hiển thị tiến độ `(X/8)` & nội dung ký ức đã mở (hoặc gợi ý vùng đất nếu chưa tìm thấy).
  - `VictoryModalView` hiển thị tổng kết ký ức `(X/8)` & lời kết *Giấc Ngủ Của Đảo*.
- **FR-S10-02 (Đồng Hồ Thế Giới & Thời Tiết Nhẹ Nhàng — `src/domain/worldClock.ts`):**
  - `advanceWorldClock(state, dtSeconds)`: xoay vòng `worldTimeMinutes` (`0..1440`), trả về `TimePeriod` (`morning` `360..719`, `afternoon` `720..1049`, `dusk` `1050..1199`, `night` `1200..1439` hoặc `0..359`). Không phạt kiệt sức/ngất khi đêm muộn.
  - `setWeatherState()` / chuyển đổi thời tiết nhẹ `'clear' | 'breeze' | 'light_rain' | 'firefly_mist'`.
  - `getDayNightLighting(worldTimeMinutes)`: trả về màu phủ HD dịu mắt (`overlayColor`, `overlayAlpha`, `lanternBoost`) để giữ pixel 480×270 sắc nét và làm ấm đèn lồng/lửa trại vào lúc hoàng hôn & ban đêm.
  - `HudView`: hiển thị `hud-clock` gọn nhẹ (icon buổi + `HH:MM` + icon thời tiết), không làm tràn ngang màn hình Mobile (`390×844` & `844×390`).
  - `WorldRenderer`: phủ lớp ánh sáng Ngày/Đêm dịu mắt + hạt mưa nhẹ Zero-GC khi `weatherState === 'light_rain'`.
- **FR-S10-03 (Trận Trùm 2 Pha Tương Thích Ngược — `src/domain/battleEngine.ts` & `src/ui/battleView.ts`):**
  - Thêm `bossPhaseCount` (mặc định `1` để 100% test Lát 1–9 không đổi), `bossPhase` (`1 | 2`), `phase2BarrierActive` (`boolean`).
  - Khi `bossPhaseCount >= 2` và `bossPhase === 1`, nếu HP của Boss còn `> 0` và `<= 50%` `maxHp`: tự chuyển sang `bossPhase = 2` và kích hoạt `phase2BarrierActive = true` (giảm 35% sát thương đòn thường, hiển thị huy hiệu Pha 2 / Lá Chắn trong `BattleView`).
  - Lá Chắn Pha 2 bị phá sạch (`phase2BarrierActive = false`) khi người chơi thực hiện Action Command đạt `perfect`/`good` hoặc kích hoạt `choosePurify()`.
  - 4 Thủ Hộ Đền Thờ (`npc_leader_sylva`, `npc_leader_marina`, `npc_leader_volt`, `npc_boss_aetherion`) sử dụng `bossPhaseCount: 2`.

### Business Rules
- **BR-01:** `src/domain/worldClock.ts` & `src/domain/memoryJournal.ts` thuần 100% TypeScript.
- **BR-02:** Tất cả tính năng Lát 1–9, `SaveDataV1` backward compatibility, và `loadAct1WorldBundle`/`loadPart1WorldBundle` giữ nguyên không hồi quy.

### Permissions & Integrations
- `SaveDataV1.caretakerState` lưu bền vững `discoveredMemories`, `worldTimeMinutes`, `weatherState`.

### Non Functional Requirements
- XSS-safe 100% (`createElement` + `textContent`), nút chạm `>= 48×48px`, Zero-GC 60fps, mobile không tràn ngang.

---

## 3. Acceptance Criteria
- **AC-S10-01:** `8` Ký Ức *Giấc Ngủ Của Đảo* có đủ VI/EN, `discoverMemory` chống trùng lặp, đặt `8` `memory_echo` hợp lệ trên bản đồ, lưu/tải Save không mất tiến độ.
- **AC-S10-02:** `worldClock` chuyển đổi chính xác `morning`/`afternoon`/`dusk`/`night` và thời tiết nhẹ không có hình phạt tiêu cực; `WorldRenderer` phủ sáng Ngày/Đêm & mưa nhẹ Zero-GC; `hud-clock` gọn đẹp không tràn mobile.
- **AC-S10-03:** `BattleSession` `bossPhaseCount: 2` chuyển Pha 2 ở `<= 50%` HP còn sống, bật Lá Chắn Pha 2, phá được bằng `perfect`/`good` hoặc `choosePurify()`, và 100% tương thích ngược khi `bossPhaseCount = 1`.
- **AC-S10-04:** Tab `memories` (`tab-memories` `>= 48px`) trong `CompanionMenuView`, `VictoryModalView`, `BattleView` & `HudView` XSS-safe, VI/EN đối xứng 100%, mobile `390×844` & `844×390` không tràn ngang.
- **AC-S10-05:** Playwright E2E Desktop `1280×720` & Mobile `390×844` / `844×390` kiểm chứng mở Ký Ức, xem Nhật ký trong menu, đổi Đêm/Mưa nhẹ, Trận Trùm 2 Pha & reload giữ state, `0` console error.

## Out Of Scope
- Nội dung Act 4+ phía sau Cổng Sao Bắc Đẩu (dành cho bản mở rộng Part 2).
