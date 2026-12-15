# AGENTS.md — Quy ước Dự án Aetherlings (Cozy HD-2D Nature Exploration & Creature RPG)

Tài liệu này bổ sung cho quy tắc SPDD toàn cục của Owner và định nghĩa cấu trúc, công nghệ, chuẩn kiểm thử, cũng như quy ước dữ liệu cho dự án **Aetherlings**.

## 1. Thông tin Kho mã & Môi trường
- **Thư mục gốc dự án:** `/Users/thienlehoang/.gemini/antigravity/scratch/Aetherlings`
- **Git Remote:** `https://github.com/ThienLe0911/Aetherlings.git` (nhánh chính: `main`)
- **Chế độ song song (Multi-agent / Worktree):** Khi thực thi các task độc lập song song ở giai đoạn `/implement`, mỗi subagent làm việc trên một `git worktree` / nhánh riêng biệt, sau đó merge về nhánh làm việc trước khi chạy bộ test tổng. Không tự ý `git push` khi chưa hỏi Owner.

## 2. Công nghệ & Công cụ Kiểm thử (Theo ADR-004 Accepted)
- **Ngôn ngữ & Bundler:** `TypeScript` (strict mode) + `Vite`
- **Game Engine:** Dual-Layer Crisp Pixel World (`480×270`, `imageSmoothingEnabled = false`) + HD Dynamic Warm Lighting (`1280×720 × Math.min(devicePixelRatio, 2)`, `imageSmoothingEnabled = true`, `imageSmoothingQuality = 'high'`) trên nền `HTML5 Canvas 2D`, fixed-timestep logic `60Hz` + nội suy hoạt ảnh độc lập tần số quét 60Hz/120Hz/144Hz, nhân vật `32×32` Chibi-Heroic & `Web Audio API` (âm thanh thiên nhiên gió/suối kết hợp nhạc acoustic/kalimba chill & SFX).
- **Unit & Integration Test:** `Vitest` (`npm run test`) — kiểm chứng toàn bộ logic thuần (va chạm bản đồ, nhảy trục Z, húc khối bí ẩn, công thức sát thương, cửa sổ căn nhịp Action Command, tiến hóa, kịch bản nhiệm vụ, lưu/tải & di trú file save, song ngữ VI/EN).
- **End-to-End (E2E) Test:** `Playwright` (`npm run test:e2e`) — kiểm chứng dựng hình Canvas, tương tác bàn phím Desktop, Virtual D-Pad cảm ứng Mobile viewport, chuyển ngôn ngữ, lưu/xuất state JSON và FPS ổn định không lỗi console.
- **Typecheck & Lint:** `tsc --noEmit` (`npm run typecheck`).

## 3. Cấu trúc Thư mục Chuẩn (Layout SPDD & Source)
```text
Aetherlings/
├── AGENTS.md
├── docs/
│   ├── vision/
│   │   └── vision.md                        # Tầm nhìn sản phẩm, Art Direction, Pacing, Lộ trình Phần 1 & Phần 2
│   ├── architecture/
│   │   ├── architecture.md                  # Kiến trúc Engine, Render Pipeline, Battle FSM, Input, Audio, Save
│   │   ├── data-schemas.md                  # Đặc tả JSON Schema cho Items, Map, Map Items, Creatures, Scenarios
│   │   └── decisions/
│   │       ├── README.md                    # Mục lục ADR
│   │       ├── 001-custom-2d-pixel-engine.md
│   │       ├── 002-data-driven-i18n-save-schema.md
│   │       ├── 003-hd-2d-illustrated-nature-pipeline.md
│   │       └── 004-modern-crisp-pixel-lighting-pipeline.md
│   ├── product/
│   │   ├── game-design-document.md          # GDD chi tiết Phần 1 (>60-90 phút), 24 Tinh Linh, 10 bản đồ, công thức
│   │   └── sprites-and-audio-catalog.md     # Danh mục Sprite Sheets, Palette 32 màu, Animation frames & Âm thanh
│   └── features/
│       └── part-1-island-awakening/
│           ├── spec.md                      # Spec mẹ của Phần 1
│           ├── slice-1-world-traversal-and-hud/
│           │   ├── spec.md
│           │   ├── tasks.md
│           │   └── validation.md
│           ├── slice-2-battle-capture-and-training/
│           ├── slice-3-save-state-and-rest-havens/
│           ├── slice-4-act1-meadow-and-forest-shrine/
│           ├── slice-5-act2-harbor-and-tidal-shrine/
│           └── slice-6-act3-summit-finale-and-epilogue/
├── public/
│   └── assets/
│       └── sprites/                         # Toàn bộ file PNG sprite sheets & JSON atlas được sinh/lưu tường minh
├── scripts/
│   └── generate-sprites.ts                  # Pipeline sinh sprite sheets sắc nét theo bảng màu chuẩn (reproducible)
├── src/
│   ├── app/                                 # Điều phối phiên chơi (GameSessionController), kết nối Domain <-> Engine <-> UI
│   ├── engine/                              # Game loop, HD-2D Nature Renderer, WindField, Camera, Input (Desktop+Touch), Audio, Transition
│   ├── domain/                              # Logic nghiệp vụ thuần 100% không phụ thuộc DOM/Engine (Overworld physics, Battle, Creature, Save, Quest)
│   ├── ui/                                  # Crisp HUD, Battle Menu, Action Command Ring, Bag, Dex, Settings, Virtual Pad
│   ├── i18n/                                # Từ điển song ngữ `vi.json` & `en.json` + bộ nạp bản dịch
│   └── data/                                # Cấu hình JSON thuần: items, creatures, moves, maps, map-items, scenarios
└── tests/
    ├── unit/                                # Vitest specs
    └── e2e/                                 # Playwright specs
```

## 4. Quy ước Thiết kế & Chất lượng Bắt buộc
1. **Data-Driven tuyệt đối:** Không hardcode chỉ số Tinh Linh, chiêu thức, vật phẩm, tọa độ rương/khối bí ẩn hay lời thoại NPC trong code Engine. Tất cả đọc từ `src/data/*.json` và `src/i18n/{vi,en}.json`.
2. **Độ sắc nét Dual-Layer Crisp Pixel + HD Lighting (`ADR-004`):** Lớp thế giới dựng vào offscreen Pixel Buffer `480×270` (`imageSmoothingEnabled = false`, viền tối `#262335`, autotiling bờ nước đất nung 3D, nhân vật `32×32` Chibi-Heroic) blit nearest-neighbor lên HD Display Canvas (`1280×720 × Math.min(devicePixelRatio, 2)`), sau đó phủ lớp HD Dynamic Warm Lighting (`imageSmoothingEnabled = true`) quanh lửa trại/đuốc đá/Đá Cổ Ngữ; cỏ cây vẫn uốn lượn & dạt chân theo `WindField` thời gian thực (`realDeltaSeconds`, Zero-GC hot path).
3. **Song ngữ VI / EN đồng bộ:** Mọi key hiển thị phải có đủ cả bản Tiếng Việt có dấu chuẩn và Tiếng Anh tự nhiên; đổi ngôn ngữ trong Cài đặt áp dụng tức thì mà không mất state đang chơi.
4. **Tương thích tiến (Forward Compatibility cho Phần 2):** File Save luôn gắn `schemaVersion` và vùng dữ liệu `expansionHooks` (`part1Cleared`, `sealedGateUnlocked`, `collectedRelics`, `worldFlags`) để bản cập nhật Phần 2 đọc trực tiếp file save cũ không mất đội hình Tinh Linh.
