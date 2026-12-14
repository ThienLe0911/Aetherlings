# Kiến trúc Hệ thống — Aetherlings Custom 2D Pixel Engine

## 1. Tổng quan Kiến trúc Phân tầng
Hệ thống được thiết kế theo mô hình **Clean Modular Game Architecture**, tách biệt hoàn toàn **Domain Logic (thuần TypeScript, không phụ thuộc DOM/Canvas)** khỏi **Presentation & Platform Adapters (Canvas2D, WebAudio, Input, LocalStorage)**. Nhờ đó 100% cơ chế gameplay chạy được kiểm thử tự động tốc độ cao bằng `Vitest`, đồng thời render mượt 60fps trên trình duyệt máy tính và điện thoại.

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

    subgraph EngineLayer["Tầng Engine & Thiết bị (src/engine & src/ui)"]
        Loop["Fixed-Timestep 60Hz Loop"]
        Renderer["Crisp Pixel Canvas Renderer (480x270) + Lighting"]
        HUD["Crisp HD UI Overlay & Virtual Touch Controls"]
        Audio["WebAudio Procedural Synth & SFX Mixer"]
        Input["Unified Input Mapper (Keyboard / Mouse / Touch)"]
    end

    DataLayer --> DomainLayer
    Input --> Loop
    Loop --> DomainLayer
    DomainLayer --> Renderer
    DomainLayer --> HUD
    DomainLayer --> Audio
    SaveManager <--> Storage["LocalStorage + JSON File Export/Import"]
```

---

## 2. Vòng lặp Game & Độ mượt 60fps (Fixed-Timestep Loop)
- Sử dụng `requestAnimationFrame` kết hợp **Fixed-Timestep Accumulator (`dt = 1000 / 60 ≈ 16.6667ms`)** có trần chống xoắn ốc (`maxFrameTime = 100ms` khi tab ẩn rồi mở lại).
- **Zero-GC Hot Path:** Trong hàm `update()` và `render()` chạy 60 lần/giây, tái sử dụng object pool cho hạt hiệu ứng (particles), số sát thương bay lên (floating combat text) và vector tọa độ nhằm tránh giật khung hình do Garbage Collection trên điện thoại.
- **Render nội suy & Pixel Snapping:** Vị trí logic của thực thể lưu dạng số thực (`float`), nhưng khi đưa vào `ctx.drawImage`, tọa độ màn hình được chốt nguyên (`Math.round(worldPos - cameraPos)`) trên buffer gốc `480×270` để không bao giờ xảy ra hiện tượng rách mép tile (tile bleeding) hay nhòe pixel.

---

## 3. Pipeline Hiển thị "Modern Crisp Retro"
1. **Offscreen World Buffer (`480×270`):**
   - Lớp 1: Mặt đất & Nước động (animated water/flower tiles).
   - Lớp 2: Bóng đổ động (co nhỏ và mờ dần theo độ cao nhảy `z` của nhân vật), vật phẩm trên mặt đất.
   - Lớp 3: Thực thể sắp xếp theo trục Y (`Y-sorted`: Nhân vật, NPC, Tinh Linh đi theo, Khối Bí Ẩn `?`, Bụi cỏ cao, Cây cối).
   - Lớp 4: Tán cây cao / Mái vòm (Overhead layer) & Hạt thời tiết pixel (lá bay, đom đóm, tia chớp, bụi lướt).
   - Lớp 5: Ánh sáng môi trường mềm (composite `screen`/`multiply` nhẹ cho hoàng hôn, hang pha lê phát sáng, lửa trại ấm áp).
2. **Display Viewport Scaling:**
   - Tự động co giãn lấp đầy màn hình máy tính hoặc điện thoại theo tỉ lệ 16:9 với `image-rendering: pixelated` / `crisp-edges`.
3. **Crisp HD UI & Transition Layer:**
   - Hộp thoại, thanh máu/EXP trượt mượt (`cubic-bezier` / exponential decay), vòng căn nhịp Action Command, Menu Đội hình/Túi đồ/AetherDex/Cài đặt và cụm phím ảo Mobile render ở độ phân giải gốc của thiết bị (`devicePixelRatio`), đảm bảo chữ Tiếng Việt có dấu sắc nét tuyệt đối.
   - Bộ chuyển cảnh (`TransitionController`): hỗ trợ **Iris Circle Wipe** (khi vào trận đấu/hang động), **Horizontal Slide / Cross-Fade** (khi qua cổng bản đồ) ở tốc độ 60fps không khựng.

---

## 4. Vật lý Overworld 2.5D (Đi bộ, Dash, Nhảy Trục Z & Húc Khối)
Mỗi thực thể động trên bản đồ có tọa độ `(x, y, z)` và vận tốc `(vx, vy, vz)`:
- **Di chuyển & Dash:** Tốc độ đi bộ chuẩn, giữ nút chạy/Dash tăng tốc `×1.55` kèm vệt bụi chân. Hỗ trợ trượt góc tường (corner sliding `4px`) để nhân vật không bị khựng cứng khi đi sượt mép cây/đá.
- **Nhảy trục Z (`z > 0`):**
  - Bấm nút Nhảy giúp nhân vật bật lên theo quỹ đạo parabol (`vz0`, trọng lực `g`).
  - Khi `z` vượt ngưỡng chiều cao gờ đá một chiều (`ledge`) hoặc khe nước hẹp (`gap` rộng 1 ô), nhân vật bay qua mượt mà; bóng tròn dưới mặt đất vẫn bám ở `(x, y)` tạo cảm giác 3D giả lập cực kỳ trực quan như *Mario & Luigi Superstar Saga*.
  - Khi nhảy ngay dưới hoặc cạnh **Khối Bí Ẩn (`?` Block)**, khối nảy lên (`bounce tween`) và văng vật phẩm/hồi năng lượng kèm âm thanh leng keng đặc trưng.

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
