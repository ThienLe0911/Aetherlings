# ADR 005: Chuyển Trọng Tâm Sang "Người Chăm Đảo" — Kỹ Năng Bản Đồ, Kết Bạn, Vườn Tự Chăm & Giấc Ngủ Của Đảo

- Status: Accepted
- Date: 2026-12-15
- Người đề xuất: PM / Agent (đã được Owner phê duyệt trực tiếp ngày 2026-12-15)

## Context
Sau khi hoàn thành Phần 1 (Lát 1–6), Owner đánh giá vòng lặp cốt lõi hiện tại vẫn mang màu sắc Pokémon quá rõ ("chọn starter → cỏ cao bắt quái → đánh Thủ Lĩnh lấy Ấn → đấu Boss"), và yêu cầu định hướng lại theo hướng **khám phá tự do, sáng tạo, không khí chill, vẫn có chiến đấu/đánh Boss nhưng nhịp độ thư thái**, cụ thể theo mô hình **"Người Chăm Đảo"** (*Island Caretaker*) kết hợp:
1. Tinh Linh có **kỹ năng dùng ngoài bản đồ** theo nguyên tố để mở lối khám phá/giải đố.
2. Quái **hiện hữu trực quan trên bản đồ** (`gentle` vs `corrupted`), bỏ phụ thuộc hoàn toàn vào random encounter trong cỏ cao, hỗ trợ **Quan sát + Cho ăn Kết bạn** và **Thanh Tẩy (`Purify`)** trong trận.
3. **Khu Vườn Căn Cứ (`sanctuary_garden`)** kết nối **Dịch chuyển 2 chiều tức thì** từ mọi Khoảng Nghỉ (*Safe Haven*), nơi **Tinh Linh trong `Sanctuary Box` tự chăm vườn khi người chơi đi phiêu lưu xa** (giữ ẩm, tăng tốc độ lớn, tăng sản lượng, gom vào Giỏ Thu Hoạch, tuyệt đối không héo chết), kết hợp **Nấu ăn tại Lửa Trại**.
4. Cốt truyện **"Giấc Ngủ Của Đảo"** (8 Lá Thư / Mảnh Ký Ức rải rác trên bản đồ), **Chu kỳ Ngày/Chiều/Đêm + Thời tiết êm dịu** không ép giờ, và **Boss Hộ Linh Đa Pha**.

Đồng thời, mọi file save `SaveDataV1` và toàn bộ 103 unit test + 13 E2E test của Lát 1–6 phải tiếp tục tương thích ngược hoàn toàn.

## Options

### Phương án A (Đã chọn): Mở rộng Kiến trúc Data-Driven hiện có với `caretakerState?` tùy chọn & Hệ domain mô-đun (Lát 7 → Lát 10)
- Giữ `schemaVersion: 1` trong `SaveDataV1`, bổ sung trường **tùy chọn** `caretakerState?: CaretakerStateV1` (`gardenPlots`, `harvestBasket`, `returnWaystone`, `creatureBonds`, `observedSpecies`, `discoveredMemories`, `activeMealBuff`, `worldTimeMinutes`, `weatherState`). File save cũ Lát 1–6 không có `caretakerState` vẫn qua `validateSaveDataV1` 100% và được cấp mặc định an toàn.
- Giữ `loadAct1WorldBundle()` đúng 5 map Chương 1 cho các test Chương 1; thêm bản đồ thứ 12 `sanctuary_garden` vào `loadPart1WorldBundle()`.
- Tách sạch 6 module thuần `src/domain/`: `fieldSkills.ts`, `roamingCreatures.ts`, `befriendSystem.ts`, `sanctuaryGarden.ts`, `cookingSystem.ts`, `worldClock.ts`, `memoryJournal.ts` (không chạm DOM/`window`).
- Giữ `BattleSession` tương thích ngược bằng giá trị mặc định an toàn (`isCorrupted = false`, `bossPhaseCount = 1`) và chỉ hiển thị nút **Thanh Tẩy** / chuyển pha Boss khi có cờ tương ứng.

### Phương án B: Viết lại hoàn toàn `SaveDataV2` và xóa bỏ hệ thống chiến đấu / Trainer cũ
- **Nhược điểm:** Phá vỡ toàn bộ file save Phần 1 đã bàn giao, gây hồi quy 103 test + 13 E2E hiện có và loại bỏ yếu tố đánh Boss mà Owner vẫn muốn giữ.

## Decision
Chấp thuận **Phương án A** theo phê duyệt ngày 2026-12-15 của Owner: triển khai lần lượt theo **4 lát độc lập (Lát 7 → Lát 10)** với đầy đủ TDD, E2E Desktop/Mobile (`>= 48px`, XSS-safe DOM APIs) và kiểm chứng độc lập Reviewer + QA sau mỗi lát.

## Consequences
- `src/domain/saveSystem.ts`: mở rộng `SaveDataV1` với `caretakerState?: CaretakerStateV1` (validate chặt mọi sub-field nếu xuất hiện, chấp nhận `undefined` cho save cũ).
- `src/domain/mapRegistry.ts`: giữ `loadAct1WorldBundle()` 5 map, mở rộng `loadPart1WorldBundle()` lên 12 map (thêm `sanctuary_garden`).
- `src/domain/battleEngine.ts`: hỗ trợ thêm chế độ nhịp `'chill'`, Thanh Tẩy (`choosePurify()`, phase `'purified'`), và Boss Hộ Linh Đa Pha (`bossPhaseCount`).
- `src/ui/`: bổ sung `befriendModal.ts`, `gardenModal.ts`, `cookingModal.ts`, tab Ký Ức trong `companionMenu.ts`, nút `KỸ NĂNG` trên `virtualPad.ts` (`>= 48px`) và đồng hồ Ngày/Đêm + nút `🏡 Vườn` gọn trên HUD không gây tràn Mobile `390×844`.
- Mỗi lát mới đều có bộ `spec.md`, `tasks.md`, `validation.md` riêng trong `docs/features/part-1-island-awakening/`.
