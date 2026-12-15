> Status: Validated

*(Đã kiểm chứng độc lập & hoàn tất chốt `T-01..T-19` ngày 2026-12-15 — mọi kiểm thử tự động đạt 100%, chờ `TC-S1-17` kiểm tay thiết bị thật).*

# Kế hoạch Triển khai (Tasks) — Lát 1: `slice-1-world-traversal-and-hud`

- **Spec dẫn chiếu:** [spec.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-1-world-traversal-and-hud/spec.md) · [Spec mẹ](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/spec.md)
- **Kiểm chứng đối chiếu:** [validation.md](file:///Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings/docs/features/part-1-island-awakening/slice-1-world-traversal-and-hud/validation.md)
- **Repo sở hữu toàn bộ task:** `Aetherlings` (`/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings`)

---

## Sơ đồ Thứ tự & Nhóm Song song (`[parallel]`)
```mermaid
flowchart LR
    T01["T-01: Khung dự án, Config JSON & i18n VI/EN"] --> T02["T-02 [parallel]: Sprite Pipeline & Canvas Renderer 480x270"]
    T01 --> T03["T-03 [parallel]: Vật lý 2.5D (Dash, Nhảy Z, Khối ?, NPC)"]
    T01 --> T04["T-04 [parallel]: Input (Phím + Mobile D-Pad) & WebAudio"]
    T02 --> T05["T-05: Lắp ghép Title, Crisp HUD, Hội thoại & Cài đặt"]
    T03 --> T05
    T04 --> T05
    T05 --> T06["T-06: Kiểm thử E2E Playwright Desktop & Mobile"]
```

---

## Danh sách Công việc (6 Tasks — Chuẩn Atomic & Testable)

- [x] **T-01: Khởi tạo khung dự án Vite + TypeScript + Vitest + Playwright, Dữ liệu JSON Làng Khởi Nguyên & Từ điển Song ngữ VI/EN**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** Không *(Cài đặt devDependencies đã được Owner chốt ở bước Discovery: `typescript`, `vite`, `vitest`, `@playwright/test`)*.
  - **AC phủ:** `AC-01` (nền dữ liệu bản đồ), `AC-06` (từ điển song ngữ `vi`/`en`).
  - **Mã ca kiểm thử phải xanh:** `TC-S1-01`, `TC-S1-02`, `TC-S1-11`.
  - **File dự kiến tạo/sửa:**
    - `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`, `index.html`
    - `src/domain/types.ts`, `src/domain/dataLoader.ts`
    - `src/i18n/vi.json`, `src/i18n/en.json`, `src/i18n/i18n.ts`
    - `src/data/items.config.json`, `src/data/maps/starter_village.map.json`, `src/data/map-items.config.json`
    - `tests/unit/data-i18n.spec.ts`
  - **Done khi:** `npm run typecheck` và `npx vitest run tests/unit/data-i18n.spec.ts` xanh 100%; bộ kiểm tra xác nhận mọi khóa dịch của Làng Khởi Nguyên, NPC, Khối `?` và UI Cài đặt khớp đối xứng 100% giữa `vi.json` và `en.json`, đồng thời từ chối rõ ràng khi nạp JSON sai schema.

- [x] **T-02 `[parallel]`: Pipeline sinh Sprite Sheets HD-Pixel 32 màu & Bộ Dựng Hình Canvas2D `480×270` + Chuyển cảnh 60fps**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-01` *(chạy song song độc lập file với `T-03`, `T-04`)*.
  - **AC phủ:** `AC-01`.
  - **Mã ca kiểm thử phải xanh:** `TC-S1-03`, `TC-S1-04`.
  - **File dự kiến tạo/sửa:**
    - `scripts/generate-sprites.ts`
    - `public/assets/sprites/tileset_overworld.png`, `public/assets/sprites/objects_interactive.png`, `public/assets/sprites/characters_sheet.png`, `public/assets/sprites/vfx_and_ui_icons.png`, `public/assets/sprites/atlas.json`
    - `src/engine/loop.ts`, `src/engine/camera.ts`, `src/engine/particles.ts`, `src/engine/transition.ts`, `src/engine/renderer.ts`
    - `tests/unit/camera-transition.spec.ts`
  - **Done khi:** Chạy script sinh đầy đủ 4 file PNG sắc nét theo bảng màu 32 màu cùng `atlas.json`; unit test camera clamping (không tràn rìa bản đồ ở `(0,0)` và góc tối đa), làm tròn pixel nguyên, fixed-timestep cap `100ms` và tiến trình chuyển cảnh Iris/Fade (`0 → 1`) xanh 100%.

- [x] **T-03 `[parallel]`: Vật lý Overworld 2.5D — Đi bộ, Dash, Trượt góc tường, Nhảy trục Z, Húc Khối `?` & Tương tác NPC/Cổng**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-01` *(chạy song song độc lập file với `T-02`, `T-04`)*.
  - **AC phủ:** `AC-02`, `AC-03`, `AC-04`, `AC-05`.
  - **Mã ca kiểm thử phải xanh:** `TC-S1-05`, `TC-S1-06`, `TC-S1-07`, `TC-S1-08`, `TC-S1-09`, `TC-S1-10`.
  - **File dự kiến tạo/sửa:**
    - `src/domain/collision.ts`, `src/domain/overworldSim.ts`, `src/domain/dialogueController.ts`
    - `tests/unit/overworld-physics.spec.ts`, `tests/unit/interaction-qblock.spec.ts`
  - **Done khi:** Toàn bộ unit test vật lý & tương tác xanh: chuẩn hóa đi chéo, Dash `×1.55`, trượt góc tường `≤ 4px`, khóa nhảy kép, nhảy vượt gờ đá/khe suối 1 ô (và đẩy an toàn về bờ nếu hụt đà), húc Khối `?` nhận thưởng đúng 1 lần, mở/đóng thoại khóa di chuyển, và chặn cổng Đông an toàn khi thiếu cờ `flag_chosen_starter`.

- [x] **T-04 `[parallel]`: Bộ Điều Khiển Đa Thiết Bị (Keyboard + Mobile Virtual D-Pad) & WebAudio Procedural Synth**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-01` *(chạy song song độc lập file với `T-02`, `T-03`)*.
  - **AC phủ:** `AC-06` (âm thanh), `AC-07` (điều khiển Desktop & Mobile cảm ứng đa điểm).
  - **Mã ca kiểm thử phải xanh:** `TC-S1-12`, `TC-S1-13`.
  - **File dự kiến tạo/sửa:**
    - `src/engine/input.ts`, `src/engine/audio.ts`, `src/ui/virtualPad.ts`
    - `tests/unit/input-audio.spec.ts`
  - **Done khi:** Unit test ánh xạ phím + vector cảm ứng D-Pad đa điểm (vừa giữ hướng + Dash vừa nhấn Nhảy) xanh; `AudioEngine` kẹp an toàn âm lượng `[0..1]`, không tự kích hoạt trước tương tác người dùng và không văng lỗi trong môi trường thiếu `AudioContext`.

- [x] **T-05: Lắp ghép Màn hình Tiêu đề, Crisp HD HUD, Hộp thoại NPC & Bảng Cài đặt Song ngữ**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-02, T-03, T-04`.
  - **AC phủ:** `AC-01`, `AC-05`, `AC-06`, `AC-07`.
  - **Mã ca kiểm thử phải xanh:** `TC-S1-03`, `TC-S1-10`, `TC-S1-11`, `TC-S1-12`, `TC-S1-13`.
  - **File dự kiến tạo/sửa:**
    - `src/styles/main.css`
    - `src/ui/titleScreen.ts`, `src/ui/hud.ts`, `src/ui/dialogueBox.ts`, `src/ui/settingsModal.ts`
    - `src/main.ts`
  - **Done khi:** Build production (`npm run build`) và `npm run typecheck` thành công không cảnh báo; mở game chạy mượt từ Màn hình Tiêu đề → chuyển cảnh Iris vào `starter_village`, đầy đủ HUD sắc nét, thông báo nhận quà Khối `?`, hộp thoại NPC và bảng Cài đặt đổi VI ↔ EN tức thì.

- [x] **T-06: Kiểm thử E2E Playwright Đa Thiết Bị (Desktop & Mobile Viewport) cho toàn bộ AC Lát 1**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-05`.
  - **AC phủ:** `AC-01`, `AC-02`, `AC-03`, `AC-04`, `AC-05`, `AC-06`, `AC-07`.
  - **Mã ca kiểm thử phải xanh:** `TC-S1-14`, `TC-S1-15`, `TC-S1-16` *(và sẵn sàng bước kiểm tay `TC-S1-17`)*.
  - **File dự kiến tạo/sửa:**
    - `tests/e2e/slice1-overworld.spec.ts`
  - **Done khi:** `npm run test` (Vitest) và `npm run test:e2e` (Playwright trên cả viewport Desktop `1280×720` lẫn Mobile Touch `390×844` / `844×390`) xanh 100%, 0 lỗi console/pageerror.

---

## Nhiệm vụ Bổ sung — `CHG-01` (5 Tasks: Chuyển Cozy HD-2D Nature & Khắc phục `/validate`)

```mermaid
flowchart LR
    T07["T-07: Tách app/gameSession, Gờ 1 chiều, Space/Esc & i18n Đá Cổ Ngữ"] --> T08["T-08 [parallel]: WindField & GameLoop realDeltaSeconds"]
    T07 --> T09["T-09 [parallel]: WebAudio Thiên nhiên Chill & Typewriter 2 nhịp"]
    T08 --> T10["T-10: HD-2D Nature Renderer 1280x720xDPR, Sprites & CSS"]
    T09 --> T10
    T10 --> T11["T-11: Unit Tests & E2E Playwright cho CHG-01 (AC-01..AC-09)"]
```

- [x] **T-07: Tách tầng `src/app/gameSession.ts`, Siết Gờ Đá Một Chiều + Lối Thoát Đảo Suối, `Space`/`Esc` & Cập nhật i18n Đá Cổ Ngữ**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** Không *(nền cho `T-08`, `T-09`)*.
  - **AC phủ:** `AC-03`, `AC-04`, `AC-05`, `AC-06`, `AC-09`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG1-01`, `TC-CHG1-02`, `TC-CHG1-04`.
  - **File dự kiến tạo/sửa:**
    - `src/app/gameSession.ts` *(di chuyển từ `src/domain/gameSession.ts` — `MEDIUM-03`)*
    - `src/domain/collision.ts`, `src/domain/overworldSim.ts` *(gờ đá một chiều `HIGH-01`, `Space` ưu tiên mở thoại `MEDIUM-02`)*
    - `src/data/maps/starter_village.map.json` *(mở ô đất đi bộ thoát bờ Tây khe suối `(27..28, 23)` chống soft-lock)*
    - `src/i18n/vi.json`, `src/i18n/en.json` *(cập nhật từ ngữ sang Đá Cổ Ngữ / Quả Tinh Linh thay cho Khối `?`)*
  - **Done khi:** `src/domain/**` không còn import `src/engine/*`; nhảy ngược chiều lên `LEDGE_SOUTH` / `LEDGE_EAST` bị chặn nhưng đi bộ thoát từ đảo suối `(32, 21)` qua `(27..28, 23)` hoạt động trơn tru; bấm `Space` khi đối diện NPC mở thoại; `Esc` đóng mở Cài đặt trên cả Title Screen.

- [x] **T-08 `[parallel]`: Trường Gió Thiên Nhiên Thời Gian Thực (`WindField`) & Vòng Lặp Độc Lập Tần Số Quét (`realDeltaSeconds`)**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-07` *(chạy song song độc lập file với `T-09`)*.
  - **AC phủ:** `AC-08`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG1-05`.
  - **File dự kiến tạo/sửa:**
    - `src/engine/windField.ts` *(mới: tính sóng gió đa tần theo thời gian & lực uốn dạt cỏ đàn hồi quanh vị trí/vận tốc nhân vật)*
    - `src/engine/loop.ts` *(truyền `realDeltaSeconds` kẹp `<= 0.05s` vào `onRender` — `MEDIUM-04`)*
    - `src/engine/particles.ts` *(hỗ trợ hạt lá nắng rơi, phấn hoa vàng & khói ống khói Zero-GC)*
  - **Done khi:** Unit test `WindField` chứng minh sóng gió chạy đều theo `dt` độc lập 60Hz vs 120Hz và cụm cỏ gần nhân vật bị uốn dạt rõ rệt rồi đàn hồi mượt khi nhân vật rời đi.

- [x] **T-09 `[parallel]`: Âm Thanh Thiên Nhiên Chill (Gió/Suối + Kalimba) & Hộp Thoại Chạy Chữ Typewriter 2 Nhịp**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-07` *(chạy song song độc lập file với `T-08`)*.
  - **AC phủ:** `AC-05`, `AC-06`, `AC-09`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG1-03`, `TC-CHG1-06`.
  - **File dự kiến tạo/sửa:**
    - `src/domain/dialogueController.ts`, `src/ui/dialogueBox.ts` *(chạy chữ mượt ~45 ký tự/giây: bấm lần 1 hiện đủ câu, bấm lần 2 chuyển câu/đóng — `MEDIUM-01`)*
    - `src/engine/audio.ts` *(lớp thiên nhiên gió/suối dịu + hợp âm Kalimba/Acoustic chill + tiếng chuông pha lê cổ ngữ, an toàn Node/Safari)*
  - **Done khi:** Test typewriter 2 nhịp xanh 100%; `AudioEngine` kẹp âm lượng `[0..1]`, kích hoạt mượt sau `unlock()` và không crash trong headless Node.

- [x] **T-10: Bộ Dựng Hình Cozy Illustrated HD-2D Nature (`1280×720 × DPR`), Pre-baked Terrain Cache, HD Textures & CSS**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-08, T-09`.
  - **AC phủ:** `AC-01`, `AC-04`, `AC-08`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG1-07`.
  - **File dự kiến tạo/sửa:**
    - `scripts/generate-sprites.ts`, `public/assets/sprites/*` *(HD botanical/UI textures + `atlas.json`)*
    - `src/engine/renderer.ts` *(Pre-baked Static Terrain Cache hữu cơ, suối trong sỏi + caustic + lau sậy/bèo, thảm cỏ & hoa uốn theo `WindField`, cây cổ thụ nhiều tầng + bóng nắng, nhà gỗ khói ống khói, Đá Cổ Ngữ / Quả Tinh Linh phát sáng, nhân vật 2D khăn choàng bay & chớp mắt, tia nắng xiên Zero-GC)*
    - `index.html`, `src/styles/main.css`, `src/main.ts` *(canvas `1280×720 × DPR`, `imageSmoothingEnabled = true`, CSS sắc nét trên Desktop & Mobile)*
  - **Done khi:** `npm run sprites`, `npm run typecheck` và `npm run build` thành công không lỗi; renderer vẽ mượt trên canvas `width >= 1280` với `imageSmoothingEnabled === true` không tạo closure rác mỗi frame.

- [x] **T-11: Cập nhật Unit Tests (`Vitest`) & E2E Playwright (`AC-01`..`AC-09`) kèm Chụp Ảnh Kiểm Chứng Mới**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-10`.
  - **AC phủ:** `AC-01`..`AC-09`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG1-01`..`TC-CHG1-08` *(cùng toàn bộ `TC-S1-01`..`16`, `TC-QA-S1-01`..`07`)*.
  - **File dự kiến tạo/sửa:**
    - `tests/unit/chg1-hd-nature.spec.ts`
    - `tests/unit/overworld-physics.spec.ts`, `tests/unit/session-integration.spec.ts`, `tests/unit/camera-transition.spec.ts` *(cập nhật assert phù hợp gờ 1 chiều & `src/app/gameSession`)*
    - `tests/e2e/slice1-overworld.spec.ts`
  - **Done khi:** `npm run typecheck`, `npm test` (Vitest) và `npm run test:e2e` (Playwright Desktop `1280×720` + Mobile Touch `390×844` / `844×390`) xanh 100%, 0 lỗi console/pageerror, xuất ảnh chụp HD-2D Nature mới để trình Owner.

---

## Nhiệm vụ Bổ sung — `CHG-02` (4 Tasks: Modern Crisp Pixel Art × Stardew Valley + HD Warm Lighting)

```mermaid
flowchart LR
    T12["T-12 [parallel]: Crisp Pixel Sheets 16x16/24x24 & Atlas"] --> T14["T-14: Dual-Layer Pixel+Lighting Renderer & UI Gỗ/Giấy Da"]
    T13["T-13 [parallel]: Schema Props Ấm & Tinh Linh Dạo Quanh"] --> T14
    T14 --> T15["T-15: Unit & E2E Playwright AC-01..AC-11 + 5 Ảnh Mới"]
```

- [x] **T-12 `[parallel]`: Bộ Sinh Sprite Pixel `16×16` / `24×24` Sắc Nét (`palette: Aether Verdant Pixel Cozy`)**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** Không *(chạy song song độc lập file với `T-13`)*.
  - **AC phủ:** `AC-10`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG2-01`.
  - **File dự kiến tạo/sửa:**
    - `scripts/generate-sprites.ts`
    - `public/assets/sprites/tileset_overworld.png`, `public/assets/sprites/objects_interactive.png`, `public/assets/sprites/characters_sheet.png`, `public/assets/sprites/vfx_and_ui_icons.png`, `public/assets/sprites/atlas.json`
  - **Done khi:** `npm run sprites` xuất đủ 4 PNG pixel-by-pixel và `atlas.json` mang `paletteName: "Aether Verdant Pixel Cozy"` với viền tím-than `#262335`, autotile bờ nước đất nung 3D + mặt nước 3 tầng + bọt trắng 4 frame, cỏ ô-liu/rêu, rừng thông xanh & cây tán đỏ mùa thu, nhà gỗ mái ngói + Lab Stardew, lửa trại (4 frame), chậu đuốc đá (4 frame), thùng/hòm/gốc cây/đá rêu, Đá Cổ Ngữ, nhân vật `16×24` 4 hướng và 2 loài Tinh Linh làng (`meadow_slime`, `bloom_bud`).

- [x] **T-13 `[parallel]`: Dữ liệu Props Đời Sống & Hệ thống Tinh Linh Dạo Quanh Thuần Domain**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** Không *(chạy song song độc lập file với `T-12`)*.
  - **AC phủ:** `AC-11`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG2-02`, `TC-CHG2-03`.
  - **File dự kiến tạo/sửa:**
    - `src/domain/types.ts`, `src/domain/dataLoader.ts` *(mở rộng validate `decorProps` và `ambientCritters`)*
    - `src/domain/ambientCritters.ts` *(mới: mô phỏng tuần hoàn các Tinh Linh làng dạo quanh trong bán kính cỏ hợp lệ, nhún nhảy theo nhịp, không vào nước/tường/cổng, giữ `src/domain/` thuần 100%)*
    - `src/data/maps/starter_village.map.json` *(bổ sung lửa trại, chậu đuốc đá, thùng/hòm/gốc cây/đá rêu và 4–5 Tinh Linh làng, bảo đảm không chặn lối thoát `(27..28, 23)` hay Đá Cổ Ngữ)*
    - `src/app/gameSession.ts` *(cập nhật vòng tick `ambientCritters` theo fixed-step `16.67ms`)*
  - **Done khi:** `dataLoader` chấp nhận cấu hình `decorProps`/`ambientCritters` hợp lệ và từ chối cấu hình sai tọa độ/loại; `ambientCritters` mô phỏng 10 giây không vượt ranh giới cỏ, không đè nhân vật tại lối thoát `(27..28, 23)` và `src/domain/**` vẫn thuần 100% không import `../engine/*`.

- [x] **T-14: Bộ Dựng Hình Dual-Layer (`480×270` Crisp Pixel + `1280×720 × DPR` HD Warm Lighting) & UI Khung Gỗ / Giấy Da Stardew**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-12, T-13`.
  - **AC phủ:** `AC-10`, `AC-11`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG2-04`, `TC-CHG2-05`.
  - **File dự kiến tạo/sửa:**
    - `src/engine/renderer.ts` *(Pre-baked Bitmask Autotile Pixel Terrain Cache `480×270` với `imageSmoothingEnabled = false`; cỏ pixel đung đưa & dạt quanh chân theo `WindField`; Y-sort Zero-GC vẽ cây nhiều tầng, nhà Stardew, props, Tinh Linh, Đá Cổ Ngữ, nhân vật `16×24`; blit sắc nét lên HD Display Canvas `1280×720 × DPR` rồi chạy HD Warm Lighting Pass với `imageSmoothingEnabled = true` cho quầng sáng lửa trại/đuốc đá/Đá Cổ Ngữ + xuất telemetry kiểm chứng)*
    - `src/engine/particles.ts` *(bổ sung hạt tàn lửa ấm `ember` & đom đóm nhẹ `firefly` cùng khói ống khói/lá/bụi chân Zero-GC)*
    - `src/styles/main.css`, `src/ui/titleScreen.ts`, `src/ui/hud.ts`, `src/ui/dialogueBox.ts`, `src/ui/settingsModal.ts`, `src/ui/virtualPad.ts` *(phong cách khung gỗ sồi ấm + giấy da kem kiểu Stardew Valley, vẫn giữ nút Mobile `≥ 48×48px`)*
    - `src/i18n/vi.json`, `src/i18n/en.json`, `src/main.ts` *(cập nhật khóa dịch khớp UI nếu cần, bảo toàn đối xứng 100%)*
  - **Done khi:** `npm run typecheck` và `npm run build` thành công không cảnh báo; telemetry renderer xác nhận `pixelBufferWidth === 480`, `pixelBufferHeight === 270`, `pixelSmoothing === false`, `lightingPassSmoothing === true`, có đầy đủ nguồn sáng lửa trại + đuốc đá + Đá Cổ Ngữ.

- [x] **T-15: Kiểm thử Tự động Unit (`Vitest`) & E2E Playwright (`AC-01`..`AC-11`) kèm Chụp 5 Ảnh Kiểm Chứng Mới**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-14`.
  - **AC phủ:** `AC-01`..`AC-11`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG2-01`..`TC-CHG2-06` *(cùng toàn bộ `TC-S1-01`..`16`, `TC-QA-S1-01`..`07`, `TC-CHG1-01`..`06`, `08`)*.
  - **File dự kiến tạo/sửa:**
    - `tests/unit/chg2-pixel-stardew.spec.ts` *(mới: kiểm chứng `TC-CHG2-01`..`05`)*
    - `tests/unit/chg1-hd-nature.spec.ts` *(cập nhật `TC-CHG1-07` khớp `paletteName` mới nếu cần mà không làm yếu assertion bảo vệ dữ liệu)*
    - `tests/e2e/slice1-overworld.spec.ts` *(mới/cập nhật cho `TC-CHG2-06`: kiểm Dual-Layer telemetry, Mobile portrait/landscape không tràn, toàn bộ tương tác `AC-01..07`, `AC-09`, `AC-10`, `AC-11` và chụp 5 ảnh kiểm chứng)*
  - **Done khi:** `npm run typecheck`, `npm test` (Vitest) và `npm run test:e2e` (Playwright Desktop `1280×720` + Mobile Touch `390×844` / `844×390`) xanh 100%, 0 lỗi console/pageerror, 5 ảnh PNG kiểm chứng mới sẵn sàng để Owner duyệt.

---

## Nhiệm vụ Bổ sung — `CHG-03` (3 Tasks: Nhân vật Tiny RPG Chibi-Heroic `32×32` & External Sprite Loader)

```mermaid
flowchart LR
    T16["T-16 [parallel]: Nhân vật Chibi-Heroic 32x32 & Atlas"] --> T18["T-18: Tích hợp Renderer, Full Test & Ảnh 4x"]
    T17["T-17 [parallel]: characters.config.json & External Loader"] --> T18
```

- [x] **T-16 `[parallel]`: Nâng cấp Bộ Vẽ Nhân Vật Chibi-Heroic `32×32` (`characters_sheet.png` & `atlas.json`)**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** Không *(chạy song song độc lập file với `T-17`)*.
  - **AC phủ:** `AC-12`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG3-01`.
  - **File dự kiến tạo/sửa:**
    - `scripts/generate-sprites.ts` *(nâng khung nhân vật lên `32×32` với đầu/tóc bo tròn đổ bóng 4 bậc + highlight, phụ kiện sau lưng riêng biệt cho Hero & 4 NPC, Idle thở `4` frame, Walk `4` hướng × `4` frame, blink, Jump pose cho Hero; giữ nguyên `meadow_slime` & `bloom_bud` ở vùng riêng không đè tọa độ)*
    - `public/assets/sprites/characters_sheet.png`, `public/assets/sprites/atlas.json`
  - **Done khi:** `npm run sprites` xuất `characters_sheet.png` với đủ 5 nhân vật khung `32×32` (`Idle` 4 frame, `Walk` 4 hướng × 4 frame, `Jump` Hero) và `atlas.json` khai báo đầy đủ region mới mà không làm hỏng sheet `meadow_slime` / `bloom_bud`.

- [x] **T-17 `[parallel]`: Cấu hình `characters.config.json` & Bộ Phân Giải Sprite Nhân Vật Thuần Domain**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** Không *(chạy song song độc lập file với `T-16`)*.
  - **AC phủ:** `AC-13`.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG3-02`, `TC-CHG3-03`.
  - **File dự kiến tạo/sửa:**
    - `src/domain/types.ts` *(thêm schema `CharacterSpriteConfig`, `CharacterStripAnimConfig`, `CharactersConfigFile`)*
    - `src/data/characters.config.json` *(mới: ánh xạ `hero` & 4 `npc_*` tới tọa độ `32×32`, kèm template/preset ví dụ `strip_horizontal_2dir` tương thích Tiny RPG `100×100`)*
    - `src/domain/characterSpriteSpec.ts` *(mới — thuần domain, không import `../engine/`: hàm `validateCharactersConfig` và `resolveCharacterFrame` xử lý cả `grid_4dir` lẫn `strip_horizontal_2dir` với lật hướng `flipX` & căn anchor chân)*
  - **Done khi:** `validateCharactersConfig` chấp nhận `characters.config.json` hợp lệ khớp 100% `starter_village.map.json` và từ chối dữ liệu sai; `resolveCharacterFrame` tính đúng tọa độ nguồn cho cả `32×32` 4 hướng và `100×100` Tiny RPG 2 hướng; `src/domain/**` không import `../engine/*`.

- [x] **T-18: Tích hợp Nhân Vật `32×32` + External Loader vào `WorldRenderer`, Cập nhật Kiểm thử & Ảnh Phóng 4×**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-16, T-17`.
  - **AC phủ:** `AC-12`, `AC-13` *(và hồi quy `AC-01..AC-11`)*.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG3-01`..`TC-CHG3-04`.
  - **File dự kiến tạo/sửa:**
    - `src/engine/renderer.ts` *(đọc `characters.config.json` + dùng `resolveCharacterFrame` để vẽ nhân vật `32×32` căn tâm chân chuẩn, chạy Idle thở khi đứng yên, Walk 4 frame khi đi/lướt, Jump pose khi `z > 0`, hỗ trợ render `strip_horizontal_2dir` nếu có asset ngoài)*
    - `tests/unit/chg3-tiny-rpg-characters.spec.ts` *(mới: kiểm chứng `TC-CHG3-01`..`03`)*
    - `tests/unit/chg2-pixel-stardew.spec.ts` *(cập nhật assertion `hero_walk` `32×32` khớp `CHG-03`)*
    - `tests/e2e/slice1-overworld.spec.ts` *(bổ sung `TC-CHG3-04` kiểm E2E + chụp 5 ảnh mới và cập nhật bản phóng 4× `character_assets_preview.md` & `slice1_walkthrough.md`)*
  - **Done khi:** `npm run typecheck`, `npm test` (`Vitest`), `npm run build` và `npm run test:e2e` (`Playwright`) xanh 100%, 0 lỗi console/pageerror; ảnh phóng 4× bảng nhân vật mới và ảnh ingame thể hiện rõ nét nhân vật Tiny RPG Chibi-Heroic.

---

## Nhiệm vụ Chốt Lát 1 — `CHG-04` (1 Task: Bật Va Chạm `decorProps` & Xử lý Toàn Bộ `HIGH-01` / `MEDIUM-01..03`)

- [x] **T-19: Chốt Lát 1 — Va Chạm Cứng `decorProps`, Fallback `HIGH-01`, Zero-GC Vignette `MEDIUM-01` & Siết Validate `MEDIUM-03`**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** Sau `/validate` Đợt 2.
  - **Mã ca kiểm thử phải xanh:** `TC-CHG4-01`..`TC-CHG4-04`.
  - **File dự kiến tạo/sửa:**
    - `src/domain/collision.ts`, `src/domain/ambientCritters.ts` *(bật va chạm footprint `decorProps` cho người chơi & khóa ô `decorProps` trong `reservedTiles` của Tinh Linh)*
    - `src/domain/characterSpriteSpec.ts`, `src/engine/renderer.ts` *(`resolveSafeCharacterRenderFrame` fix `HIGH-01`, pre-bake vignette `MEDIUM-01`, `pushEntity` & `sampleTreeSway` fix `LOW-01..02`, siết `validateSpriteEntry` fix `MEDIUM-03`)*
    - `scripts/generate-sprites.ts`, `src/i18n/{vi,en}.json`, `tests/e2e/slice1-overworld.spec.ts`, `tests/unit/chg4-slice1-wrapup.spec.ts`
  - **Done khi:** `npm run typecheck`, `npm test` (`Vitest`), `npm run build` và `npm run test:e2e` (`Playwright`) xanh 100%, 0 lỗi console/pageerror trước khi commit & push lên GitHub.
