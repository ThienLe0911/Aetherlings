> Status: Approved (2026-12-14)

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

- [ ] **T-01: Khởi tạo khung dự án Vite + TypeScript + Vitest + Playwright, Dữ liệu JSON Làng Khởi Nguyên & Từ điển Song ngữ VI/EN**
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

- [ ] **T-02 `[parallel]`: Pipeline sinh Sprite Sheets HD-Pixel 32 màu & Bộ Dựng Hình Canvas2D `480×270` + Chuyển cảnh 60fps**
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

- [ ] **T-03 `[parallel]`: Vật lý Overworld 2.5D — Đi bộ, Dash, Trượt góc tường, Nhảy trục Z, Húc Khối `?` & Tương tác NPC/Cổng**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-01` *(chạy song song độc lập file với `T-02`, `T-04`)*.
  - **AC phủ:** `AC-02`, `AC-03`, `AC-04`, `AC-05`.
  - **Mã ca kiểm thử phải xanh:** `TC-S1-05`, `TC-S1-06`, `TC-S1-07`, `TC-S1-08`, `TC-S1-09`, `TC-S1-10`.
  - **File dự kiến tạo/sửa:**
    - `src/domain/collision.ts`, `src/domain/overworldSim.ts`, `src/domain/dialogueController.ts`
    - `tests/unit/overworld-physics.spec.ts`, `tests/unit/interaction-qblock.spec.ts`
  - **Done khi:** Toàn bộ unit test vật lý & tương tác xanh: chuẩn hóa đi chéo, Dash `×1.55`, trượt góc tường `≤ 4px`, khóa nhảy kép, nhảy vượt gờ đá/khe suối 1 ô (và đẩy an toàn về bờ nếu hụt đà), húc Khối `?` nhận thưởng đúng 1 lần, mở/đóng thoại khóa di chuyển, và chặn cổng Đông an toàn khi thiếu cờ `flag_chosen_starter`.

- [ ] **T-04 `[parallel]`: Bộ Điều Khiển Đa Thiết Bị (Keyboard + Mobile Virtual D-Pad) & WebAudio Procedural Synth**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-01` *(chạy song song độc lập file với `T-02`, `T-03`)*.
  - **AC phủ:** `AC-06` (âm thanh), `AC-07` (điều khiển Desktop & Mobile cảm ứng đa điểm).
  - **Mã ca kiểm thử phải xanh:** `TC-S1-12`, `TC-S1-13`.
  - **File dự kiến tạo/sửa:**
    - `src/engine/input.ts`, `src/engine/audio.ts`, `src/ui/virtualPad.ts`
    - `tests/unit/input-audio.spec.ts`
  - **Done khi:** Unit test ánh xạ phím + vector cảm ứng D-Pad đa điểm (vừa giữ hướng + Dash vừa nhấn Nhảy) xanh; `AudioEngine` kẹp an toàn âm lượng `[0..1]`, không tự kích hoạt trước tương tác người dùng và không văng lỗi trong môi trường thiếu `AudioContext`.

- [ ] **T-05: Lắp ghép Màn hình Tiêu đề, Crisp HD HUD, Hộp thoại NPC & Bảng Cài đặt Song ngữ**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-02, T-03, T-04`.
  - **AC phủ:** `AC-01`, `AC-05`, `AC-06`, `AC-07`.
  - **Mã ca kiểm thử phải xanh:** `TC-S1-03`, `TC-S1-10`, `TC-S1-11`, `TC-S1-12`, `TC-S1-13`.
  - **File dự kiến tạo/sửa:**
    - `src/styles/main.css`
    - `src/ui/titleScreen.ts`, `src/ui/hud.ts`, `src/ui/dialogueBox.ts`, `src/ui/settingsModal.ts`
    - `src/main.ts`
  - **Done khi:** Build production (`npm run build`) và `npm run typecheck` thành công không cảnh báo; mở game chạy mượt từ Màn hình Tiêu đề → chuyển cảnh Iris vào `starter_village`, đầy đủ HUD sắc nét, thông báo nhận quà Khối `?`, hộp thoại NPC và bảng Cài đặt đổi VI ↔ EN tức thì.

- [ ] **T-06: Kiểm thử E2E Playwright Đa Thiết Bị (Desktop & Mobile Viewport) cho toàn bộ AC Lát 1**
  - **Repo sở hữu:** `Aetherlings`
  - **Phụ thuộc:** `Phụ thuộc T-05`.
  - **AC phủ:** `AC-01`, `AC-02`, `AC-03`, `AC-04`, `AC-05`, `AC-06`, `AC-07`.
  - **Mã ca kiểm thử phải xanh:** `TC-S1-14`, `TC-S1-15`, `TC-S1-16` *(và sẵn sàng bước kiểm tay `TC-S1-17`)*.
  - **File dự kiến tạo/sửa:**
    - `tests/e2e/slice1-overworld.spec.ts`
  - **Done khi:** `npm run test` (Vitest) và `npm run test:e2e` (Playwright trên cả viewport Desktop `1280×720` lẫn Mobile Touch `390×844` / `844×390`) xanh 100%, 0 lỗi console/pageerror.
