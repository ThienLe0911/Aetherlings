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

## 3. Pipeline Hiển thị "Cozy Illustrated HD-2D Nature" (Theo ADR-003)
1. **High-DPI Retina Canvas (`1280×720` logic × `Math.min(devicePixelRatio, 2)`):**
   - `imageSmoothingEnabled = true`, `imageSmoothingQuality = 'high'`, thế giới logic `480×270` được ánh xạ mượt bằng ma trận phóng đại vector/HD (`worldScale = 1280 / 480 ≈ 2.667x`) nên mọi đường cong lá cây, thân gỗ, đá cuội, bóng đổ mềm và nét vẽ nhân vật đều sắc nét từng điểm ảnh vật lý trên màn hình Retina & OLED.
   - **Lớp 1 — Địa hình Tĩnh Hữu cơ (Pre-baked HD Terrain Cache):** Thảm cỏ pha nhiều sắc độ tự nhiên (không lộ lưới ô vuông), lối mòn đá cuội viền cỏ mềm, quảng trường đá phiến có rêu kẽ, bờ suối cong mềm mại lót sỏi cuội.
   - **Lớp 2 — Dòng Suối Trong Suốt & Gợn Caustic:** Sỏi đáy mờ nhẹ dưới làn nước xanh ngọc, sóng gợn sáng phản chiếu nắng, bọt trắng lăn tăn quanh mố cầu gỗ & đá nhảy suối, lá bèo & cụm lau sậy đung đưa theo dòng chảy.
   - **Lớp 3 — Thảm Cỏ & Hoa Dại Uốn Lượn Theo Trường Gió (`WindField`):** Hàng trăm cụm cỏ nhọn nhiều lá & hoa dại đung đưa theo sóng gió đa tần đồng thời **uốn cong dạt ra khỏi chân nhân vật** khi đi hoặc lướt ngang qua.
   - **Lớp 4 — Thực thể Sắp xếp Chiều sâu (`Y-sorted` Zero-GC):**
     - Nhân vật chính & NPC vẽ theo tỷ lệ minh họa 2D mềm mại (tóc đổ bóng mượt, mắt chớp tự nhiên, **khăn choàng bay phấp phới theo gió & vận tốc di chuyển**, bóng tiếp xúc mềm co giãn theo `z`).
     - Nhà gỗ ấm cúng có mái ngói xếp lớp, cửa sổ tỏa nắng vàng, ống khói thả khói trắng bay lên nhẹ nhàng; Viện Nghiên Cứu mái vòm pha lê; hàng rào gỗ mộc có bụi hoa leo.
     - **Đá Cổ Ngữ / Quả Tinh Linh Treo Cành (`mystery_block`):** Trụ đá cổ rêu phong khắc ký tự phát sáng ấm hoặc quả tinh linh tỏa hào quang dịu; khi bật nhảy chạm vào sẽ nảy lên, bừng sáng hạt nắng vàng và chuyển sang trạng thái đá tĩnh đã khai mở.
     - Cây cổ thụ nhiều lớp: thân vỏ gỗ nổi vân, bóng tán lá loang lổ đung đưa trên cỏ, cụm tán lá xếp tầng rung rinh theo gió.
   - **Lớp 5 — Tán cây / Mái nhà Phía trên (`Overhead` mờ dịu khi đi khuất) & Khí quyển Chill:** Cánh hoa/lá nắng rơi theo gió, bụi phấn sáng bay lơ lửng, **tia nắng xiên ấm áp (Diagonal Sunbeams)** trôi chầm chậm trên thung lũng, ánh đèn lồng tỏa hào quang mềm.
2. **Crisp HD UI & Transition Layer:**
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
