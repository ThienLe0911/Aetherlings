# Kiến trúc Hệ thống — Aetherlings Cozy HD-2D Nature Engine

## 1. Tổng quan Kiến trúc Phân tầng
Hệ thống được thiết kế theo mô hình **Clean Modular Game Architecture**, tách biệt hoàn toàn **Domain Logic (`src/domain` — thuần TypeScript 100%, không phụ thuộc DOM/Engine)**, **App Session Coordinator (`src/app`)** và **Engine & Presentation (`src/engine`, `src/ui`)**. Nhờ đó 100% cơ chế gameplay chạy kiểm thử tự động tốc độ cao bằng `Vitest`, đồng thời render **Retina HD-2D 60fps** mượt mà trên trình duyệt máy tính và điện thoại.

```mermaid
flowchart TD
    subgraph DataLayer["Tầng Dữ liệu & Cấu hình (JSON)"]
        Items["items.config.json"]
        Creatures["creatures.config.json & moves.config.json"]
        Maps["maps/*.map.json & map-items.config.json"]
        Scenarios["scenarios/*.scenario.json"]
        I18n["i18n/vi.json & i18n/en.json"]
    end

    subgraph DomainLayer["Tầng Nghiệp vụ Thuần (src/domain)"]
        WorldSim["World & Z-Axis Physics Sim"]
        BattleFSM["Battle State Machine & Action Command"]
        Progression["Party, Dex, Evolution & Inventory"]
        QuestEngine["Scenario, Dialogue & Quest Flag Engine"]
        SaveManager["Save/Load, Checksum & Schema Migrator"]
    end

    subgraph AppLayer["Tầng Điều Phối Phiên (src/app)"]
        Session["GameSessionController"]
    end

    subgraph EngineLayer["Tầng Engine & Thiết bị (src/engine & src/ui)"]
        Loop["Fixed-Timestep 60Hz Loop + Real-Delta Render"]
        Wind["WindField & Botanical Physics"]
        Renderer["Retina HD-2D Nature Renderer (1280x720 x DPR)"]
        HUD["Crisp HD UI Overlay & Virtual Touch Controls"]
        Audio["WebAudio Nature Soundscape (Wind/Brook) + Kalimba/SFX"]
        Input["Unified Input Mapper (Keyboard / Mouse / Touch)"]
    end

    DataLayer --> DomainLayer
    Input --> Session
    Loop --> Session
    Session --> DomainLayer
    Session --> Wind
    Session --> Renderer
    Session --> HUD
    Session --> Audio
    SaveManager <--> Storage["LocalStorage + JSON File Export/Import"]
```

---

## 2. Vòng lặp Game & Độ mượt 60fps (Fixed-Timestep Loop)
- Sử dụng `requestAnimationFrame` kết hợp **Fixed-Timestep Accumulator (`dt = 1000 / 60 ≈ 16.6667ms`)** có trần chống xoắn ốc (`maxFrameTime = 100ms` khi tab ẩn rồi mở lại).
- **Zero-GC Hot Path:** Trong hàm `update()` và `render()` chạy 60 lần/giây, tái sử dụng object pool cho hạt hiệu ứng (particles), số sát thương bay lên (floating combat text) và vector tọa độ nhằm tránh giật khung hình do Garbage Collection trên điện thoại.
- **Render Nội suy & Độc lập Tần số Quét (60Hz / 120Hz / 144Hz):** Vòng lặp cập nhật logic chạy cố định `60Hz`, đồng thời truyền `realDeltaSeconds` (kẹp an toàn `<= 0.05s`) cho thời gian hoạt ảnh thiên nhiên (`WindField`, sóng nước, lá bay) để tốc độ đung đưa hoàn toàn đồng nhất trên màn hình 60Hz, 120Hz ProMotion lẫn 144Hz.
- **Pre-baked Static Terrain Cache + Zero-GC Hot Path:** Địa hình tĩnh (thảm cỏ pha sắc độ hữu cơ, lối mòn đá cuội tự nhiên, nền quảng trường đá phiến) được vẽ trước 1 lần lên offscreen buffer độ phân giải cao khi nạp map; mỗi khung hình chỉ blit vùng nhìn thấy từ cache + vẽ các lớp thiên nhiên động bằng mảng tái sử dụng không cấp phát closure mới.

---

## 3. Pipeline Hiển thị Dual-Layer Crisp Pixel + HD Dynamic Warm Lighting (Theo ADR-004 Accepted)
1. **Lớp 1 — Offscreen Pixel World Buffer (`480×270`, `imageSmoothingEnabled = false`) & Static Terrain Cache:**
   - Địa hình tĩnh (cỏ ô-liu/rêu dịu, lối mòn đá cuội, quảng trường đá phiến, **Bitmask Autotiling bờ nước đất nung 3D** + mặt nước 3 tầng độ sâu, gờ đá 3D) được vẽ trước vào Static Pixel Terrain Cache.
   - Cỏ & hoa pixel uốn lượn và dạt sang hai bên theo `WindField` thời gian thực (`realDeltaSeconds`), cùng thực thể Y-sorted Zero-GC: cây thông xanh/mùa thu, nhà gỗ & Lab kiểu Stardew, 24 props đời sống (có collision footprint), 6 Tinh Linh làng, và nhân vật `32×32` Chibi-Heroic (hỗ trợ cả `grid_4dir` lẫn `strip_horizontal_2dir` kèm fallback an toàn).
2. **Lớp 2 — HD Display Canvas (`1280×720 × Math.min(devicePixelRatio, 2)`):**
   - Blit lớp Pixel World lên Display Canvas bằng nearest-neighbor (`imageSmoothingEnabled = false`) để giữ 100% độ sắc nét pixel, phủ vignette pre-baked (Zero-GC), rồi bật `imageSmoothingEnabled = true` vẽ **HD Dynamic Warm Lighting Pass** cho lửa trại, chậu đuốc đá, Đá Cổ Ngữ & cửa sổ nhà ấm.
3. **Lớp 3 — Stardew-Style Wood & Parchment UI + Transition Layer:**
   - Hộp thoại sắc nét hỗ trợ **chạy chữ mượt 2 nhịp bấm** (bấm lần 1 hiện nhanh hết câu, bấm lần 2 chuyển câu/đóng), thanh HUD gọn, chuyển cảnh **Iris Wipe / Smooth Fade** 60fps.

---

## 4. Vật lý Overworld 2.5D (Đi bộ, Dash, Nhảy Trục Z & Húc Khối)
Mỗi thực thể động trên bản đồ có tọa độ `(x, y, z)` và vận tốc `(vx, vy, vz)`:
- **Di chuyển & Dash:** Tốc độ đi bộ chuẩn, giữ nút chạy/Dash tăng tốc `×1.55` kèm vệt bụi chân. Hỗ trợ trượt góc tường (corner sliding `4px`) để nhân vật không bị khựng cứng khi đi sượt mép cây/đá.
- **Nhảy trục Z (`z > 0`):**
  - Bấm nút Nhảy giúp nhân vật bật lên theo quỹ đạo parabol (`vz0`, trọng lực `g`).
  - Khi `z` vượt ngưỡng chiều cao gờ đá một chiều (`ledge`) hoặc khe nước hẹp (`gap` rộng 1 ô), nhân vật bay qua mượt mà; bóng tròn dưới mặt đất vẫn bám ở `(x, y)` tạo cảm giác 3D giả lập cực kỳ trực quan như *Mario & Luigi Superstar Saga*.
  - Khi nhảy gần **Đá Cổ Ngữ / Quả Tinh Linh Treo Cành (`mystery_block`)**, cổ ngữ bừng sáng và nảy lên (`bounce tween`), văng vật phẩm/hồi năng lượng kèm âm thanh chuông pha lê ngân vang.

---

## 5. Máy Trạng Thái Chiến Đấu (Battle FSM) & Action Command
```mermaid
stateDiagram-v2
    [*] --> IntroTransition
    IntroTransition --> TurnCommandSelect
    TurnCommandSelect --> ActionExecution : Chọn Chiêu / Ngọc Thu Phục / Vật Phẩm / Đổi Tinh Linh / Rút Lui
    ActionExecution --> ActionCommandWindow : Chiêu có nhịp căn (Attack / Guard)
    ActionCommandWindow --> DamageAndEffects : Ghi nhận Perfect / Good / Normal
    DamageAndEffects --> CheckFaintOrCapture
    CheckFaintOrCapture --> TurnCommandSelect : Cả hai bên còn chiến đấu
    CheckFaintOrCapture --> ExpAndEvolution : Đối phương ngất / Thu phục thành công
    CheckFaintOrCapture --> SafeRetreatToHaven : Đội người chơi ngất hết (Đưa về Trạm Nghỉ gần nhất, không Game Over mất đồ)
    ExpAndEvolution --> [*]
    SafeRetreatToHaven --> [*]
```
- **Action Command Window:** Mỗi chiêu thức cấu hình `timingWindowMs` (mặc định: vùng *Good* `220ms`, vùng *Perfect* `95ms`; ở chế độ *Thư Giãn*: mở rộng `×1.6` hoặc tự động *Good*).
- **Không phũ phàng khi thua:** Nếu cả đội Tinh Linh kiệt sức, người chơi được đưa về **Trạm Nghỉ / Lửa Trại gần nhất** với đội hình hồi phục 100%, giữ nguyên EXP và vật phẩm đã nhặt để không gây ức chế.

---

## 6. Đa Nền Tảng (Desktop & Mobile) & Âm thanh
- **Unified Input Abstraction:** Ánh xạ đồng thời Bàn phím (`WASD`/Mũi tên, `Space`/`J` Xác nhận-Nhảy, `Shift`/`K` Dash-Hủy, `Esc`/`M` Menu), Chuột/Click trực tiếp trên UI, và **Virtual Touch Controls** (D-Pad 8 hướng có deadzone mượt bên trái + cụm nút `A / Nhảy`, `B / Lướt`, `Menu` bên phải, tự hiện khi phát hiện sự kiện `pointerType === 'touch'` hoặc màn hình di động, khóa zoom/cuộn trình duyệt `touch-action: none`).
- **WebAudio Synth Engine:** Bộ tổng hợp âm thanh đa kênh thuần WebAudio (Pulse, Triangle, Sine, Filtered Noise + Delay/Reverb nhẹ) tái tạo nhạc nền riêng biệt cho Làng/Khoảng nghỉ, Đồng cỏ, Hang động, Trận đấu thường, Trận đấu Thủ Lĩnh và đầy đủ SFX (nhảy, húc khối, tung ngọc, căn nhịp Perfect, lên cấp, tiến hóa). Tự mở khóa AudioContext ngay thao tác chạm đầu tiên trên iOS/Android.

---

## 7. Kiến trúc Lưu State & Đồng bộ Thiết bị
- **3 Tầng Lưu Trữ:**
  1. `Auto-Save Slot`: tự động lưu khi qua cửa bản đồ, nghỉ tại Lửa trại/Trạm hồi phục, sau trận thắng Thủ Lĩnh hoặc hoàn thành nhiệm vụ.
  2. `Manual Save Slots (Slot 1, Slot 2, Slot 3)`: lưu/tải chủ động bất kỳ lúc nào ngoài trận đấu.
  3. `Cross-Device JSON Export / Import`: xuất toàn bộ state thành file `.json` (hoặc chuỗi mã hóa Base64 gọn nhẹ) để tải sang điện thoại/máy tính khác chơi tiếp; có bộ kiểm tra schema & khôi phục an toàn nếu file lỗi.
