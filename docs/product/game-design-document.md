# Tài liệu Thiết kế Trò chơi (GDD) — Aetherlings: Phần 1 (Phong Ấn Đảo Tinh Linh)

## 1. Cốt truyện & Bối cảnh Phần 1
Hòn đảo **Aetheria** vốn được cân bằng bởi 3 Ngôi Đền Nguyên Tố (Thảo Mộc, Thủy Triều, Lôi Quang) hội tụ năng lượng về **Đỉnh Phong Ấn**. Gần đây, những cơn chấn động lạ làm cầu đá gãy đổ, các khối di tích cổ đại trồi lên mặt đất và Tinh Linh hoang dã trở nên xao động.

Trong vai một **Tân Huấn Luyện Gia** tại *Làng Khởi Nguyên*, người chơi nhận người bạn đồng hành đầu tiên từ Giáo sư Linh, lên đường khám phá 3 vùng sinh thái, mở khóa 3 Ấn Ký Nguyên Tố, giúp đỡ cư dân trên đảo và hóa giải nguồn năng lượng Hư Không trên Đỉnh Phong Ấn — mở ra bí ẩn về **Cánh Cổng Cổ Đại Phương Bắc** dẫn sang Phần 2.

---

## 2. Cấu trúc Bản đồ & Nhịp điệu Thời lượng (> 65–95 phút)

| STT | Khu vực Bản đồ (`mapId`) | Loại nhịp | Cơ chế nổi bật (Mario × Pokémon) | Thời lượng dự kiến |
|---|---|---|---|---|
| 1 | **Làng Khởi Nguyên** (`starter_village`) | **Khoảng nghỉ 0** | Yên bình bên suối trong & gió mát, chọn 1/3 Tinh Linh khởi đầu, sân tập Nhảy bậc đá & chạm Đá Cổ Ngữ đầu tiên, khu đất chờ mở Nông trại Phần 2. | ~8–10 phút |
| 2 | **Đồng Cỏ Gió Xanh** (`emerald_meadow`) | Khám phá nhẹ | Thảm cỏ cao rẽ sóng bắt Tinh Linh đầu tay, gờ đá nhảy một chiều, 3 Đá Cổ Ngữ / Quả Tinh Linh trên mô đất cao, 2 Huấn luyện viên tập sự. | ~10–12 phút |
| 3 | **Trạm Lửa Trại Lữ Khách** (`traveler_campfire`) | **Khoảng nghỉ 1** | Lửa trại hồi phục miễn phí, nhạc acoustic êm dịu, NPC kể truyền thuyết, đổi Quả Mọng, nhiệm vụ phụ đầu tiên. | ~5 phút |
| 4 | **Rừng Nấm Phát Quang** (`glowshroom_woods`) | Giải đố & Đi rừng | Nấm phát sáng trong bóng râm, giải đố dẫm công tắc mở cầu gỗ & nhảy qua khe suối hẹp, Tinh Linh hệ Thảo/Lôi hiếm. | ~10–12 phút |
| 5 | **Đền Thảo Mộc** (`sylvan_shrine`) | **Thử thách Đền 1** | 2 hộ vệ Đền + đấu **Thủ Lĩnh Lý (Sylva)** (cấp khuyến nghị Lv.10–11). Nhận *Ấn Thảo Mộc*. | ~8 phút |
| 6 | **Thị Trấn Hải Đăng** (`harbor_town`) | **Khoảng nghỉ 2** | Cảng biển thoáng đãng, Cửa hàng tổng hợp, **Quán Trà Tinh Linh** (nhận 3 Side Quests, kiểm tra mốc thưởng AetherDex). | ~8–10 phút |
| 7 | **Đèo Đá Dựng & Bờ Sóng** (`cliffside_coast`) | Vận động nhiều tầng | Địa hình bậc thang ven biển: phối hợp Dash + Nhảy gờ đá tìm đường tắt & Đá Cổ Ngữ Ánh Kim; Tinh Linh khởi đầu đạt Lv.15 **Tiến Hóa**! | ~12–14 phút |
| 8 | **Hang Pha Lê & Đền Thủy Triều** (`tidal_grotto_shrine`) | **Giải đố & Đền 2** | Hang nước lấp lánh ánh lam, kích hoạt 3 trụ thủy triều hạ mực nước, đấu **Thủy Sư Hải (Marina)** (Lv.17–18). Nhận *Ấn Thủy Triều*. | ~12–15 phút |
| 9 | **Ốc Đảo Suối Nước Nóng** (`sky_hotspring_haven`) | **Khoảng nghỉ 3** | Điểm nghỉ lưng chừng núi mây mù ấm áp trước chặng cuối: ngâm suối hồi 100% HP/Stamina + nhận buff Tinh Thần, cửa hàng cao cấp, ngắm hoàng hôn. | ~6 phút |
| 10 | **Thung Lũng Lôi Vân, Đền Lôi Quang & Đỉnh Phong Ấn** (`storm_summit_sanctum` + `northern_astral_gate`) | **Cao trào & Kết Phần 1** | Giải đố bệ đá lôi quang, đấu **Lôi Sư Phong (Volt)** (Lv.22–23) → mở đường lên Đỉnh Phong Ấn quyết chiến **Hộ Pháp Hư Không Aetherion** (Lv.26). Hậu phá đảo mở lối khảo sát *Cổng Cổ Đại Phương Bắc* (Hook Phần 2). | ~18–22 phút |

> **Tổng thời lượng hoàn thành cốt truyện chính:** ~75–90 phút (và ~100–120 phút nếu hoàn thành đủ 24/24 AetherDex + 6 Nhiệm vụ phụ + Khám phá hết Đá Cổ Ngữ / Quả Tinh Linh ẩn).

---

## 3. Hệ thống Nguyên tố & Công thức Chiến đấu

### 3.1. Bảng Tương khắc 6 Nguyên tố
- **Hỏa (`Fire`)**: Khắc *Thảo* (`×1.5`), Yếu trước *Thủy* & *Địa* (`×0.67`).
- **Thủy (`Water`)**: Khắc *Hỏa* & *Địa* (`×1.5`), Yếu trước *Thảo* & *Lôi* (`×0.67`).
- **Thảo (`Grass`)**: Khắc *Thủy* & *Địa* (`×1.5`), Yếu trước *Hỏa* (`×0.67`).
- **Lôi (`Electric`)**: Khắc *Thủy* (`×1.5`), Yếu trước *Địa* (`×0.67`).
- **Địa (`Earth`)**: Khắc *Hỏa* & *Lôi* (`×1.5`), Yếu trước *Thủy* & *Thảo* (`×0.67`).
- **Quang / Hư Không (`Aether`)**: Gây `×1.25` lên chính hệ `Aether`, trung tính (`×1.0`) với 5 hệ tự nhiên — dùng cho các Tinh Linh Cổ Đại và chiêu thức đặc biệt.

### 3.2. Công thức Toán học Cân bằng
- **Chỉ số theo Cấp (`Lv = 1..30` ở Phần 1):**
  $$\text{HP} = \lfloor \frac{2 \times \text{BaseHP} \times \text{Lv}}{45} \rfloor + \text{Lv} + 14$$
  $$\text{Stat} = \lfloor \frac{2 \times \text{BaseStat} \times \text{Lv}}{50} \rfloor + 7$$
- **Sát thương cơ bản & Hệ số Action Command:**
  $$\text{Damage} = \max\left(1,\ \lfloor \left(\frac{0.45 \times \text{Lv} + 3}{12} \times \text{Power} \times \frac{\text{Atk}}{\text{Def}}\right) \times M_{\text{STAB}} \times M_{\text{Type}} \times M_{\text{Timing}} \times M_{\text{Held}} \rfloor\right)$$
  Trong đó:
  - $M_{\text{STAB}} = 1.2$ nếu chiêu cùng hệ với Tinh Linh sử dụng.
  - $M_{\text{Timing}}$ khi tấn công: `1.25` (*Tuyệt Hảo / Perfect*), `1.12` (*Chuẩn / Good*), `1.0` (*Thường*).
  - $M_{\text{Timing}}$ khi phòng thủ (đỡ đòn đối phương): `0.65` (*Đỡ Tuyệt Hảo*), `0.82` (*Đỡ Chuẩn*), `1.0` (*Không đỡ*).
- **Tỷ lệ Thu phục (Capture Probability):**
  $$P_{\text{catch}} = \min\left(0.98,\ \frac{(3 \times \text{HP}_{\max} - 2 \times \text{HP}_{\text{cur}})}{3 \times \text{HP}_{\max}} \times \frac{\text{CatchRate}}{100} \times M_{\text{Orb}} \times M_{\text{Status}}\right)$$
  *(Không cho phép thu phục Tinh Linh của Huấn luyện viên khác; Tinh Linh Thủ Lĩnh Hư Không cuối game có trận tái đấu tự nguyện sau phá đảo để thu phục hợp lệ).*

---

## 4. Danh sách 24 Loài Tinh Linh Phần 1 (AetherDex #001 – #024)

| #Dex | Mã (`id`) | Tên VI / EN | Hệ | Bậc & Tiến hóa | Vùng xuất hiện |
|---|---|---|---|---|---|
| 001 | `pyrokit` | Hỏa Hồ / Pyrokit | Hỏa | Khởi đầu → Lv.15 `#002` | Làng Khởi Nguyên |
| 002 | `flarevulp` | Viêm Hồ / Flarevulp | Hỏa · Quang | Tiến hóa từ `#001` | Tiến hóa |
| 003 | `aquafin` | Thủy Long / Aquafin | Thủy | Khởi đầu → Lv.15 `#004` | Làng Khởi Nguyên |
| 004 | `tidaldrake` | Hải Long / Tidaldrake | Thủy · Lôi | Tiến hóa từ `#003` | Tiến hóa |
| 005 | `verdapaw` | Thảo Miêu / Verdapaw | Thảo | Khởi đầu → Lv.15 `#006` | Làng Khởi Nguyên |
| 006 | `florapanther` | Lâm Báo / Florapanther | Thảo · Địa | Tiến hóa từ `#005` | Tiến hóa |
| 007 | `breezeling` | Chim Gió / Breezeling | Thảo | Bậc 1 → Lv.12 `#008` | Đồng Cỏ Gió Xanh |
| 008 | `galewing` | Phong Vũ / Galewing | Thảo · Quang | Tiến hóa từ `#007` | Đèo Đá Dựng |
| 009 | `mossbun` | Thỏ Rêu / Mossbun | Thảo · Địa | Bậc 1 → Lv.13 `#010` | Đồng Cỏ Gió Xanh |
| 010 | `briarhare` | Thỏ Gai Ngọc / Briarhare | Thảo · Địa | Tiến hóa từ `#009` | Rừng Nấm Phát Quang |
| 011 | `sparkmite` | Đom Đóm Lôi / Sparkmite | Lôi | Bậc 1 → Lv.14 `#012` | Rừng Nấm Phát Quang |
| 012 | `lumivolt` | Quang Điệp Lôi / Lumivolt | Lôi · Quang | Tiến hóa từ `#011` | Thung Lũng Lôi Vân |
| 013 | `sporecap` | Nấm Đèn / Sporecap | Thảo | Bậc 1 → Lv.14 `#014` | Rừng Nấm Phát Quang |
| 014 | `mycelord` | Vệ Sĩ Nấm Quang / Mycelord | Thảo · Quang | Tiến hóa từ `#013` | Đền Thảo Mộc / Rừng sâu |
| 015 | `pebblecrab` | Cua Đá Cuội / Pebblecrab | Thủy · Địa | Bậc 1 → Lv.16 `#016` | Đèo Đá Dựng |
| 016 | `reefguard` | Giáp Cua San Hô / Reefguard | Thủy · Địa | Tiến hóa từ `#015` | Hang Pha Lê |
| 017 | `mistjelly` | Sứa Sương Lam / Mistjelly | Thủy | Bậc 1 → Lv.17 `#018` | Hang Pha Lê |
| 018 | `abyssora` | Sứa Pha Lê / Abyssora | Thủy · Quang | Tiến hóa từ `#017` | Đền Thủy Triều |
| 019 | `embermole` | Chuột Chũi Lửa / Embermole | Địa · Hỏa | Bậc 1 → Lv.18 `#020` | Đèo Đá Dựng / Suối Nước Nóng |
| 020 | `magmaclaw` | Giáp Thú Dung Nham / Magmaclaw | Địa · Hỏa | Tiến hóa từ `#019` | Thung Lũng Lôi Vân |
| 021 | `voltlynx` | Linh Miêu Sét / Voltlynx | Lôi | Bậc 1 → Lv.20 `#022` | Thung Lũng Lôi Vân |
| 022 | `thunderfang` | Lôi Hổ / Thunderfang | Lôi · Hỏa | Tiến hóa từ `#021` | Thung Lũng Lôi Vân |
| 023 | `crystag` | Lộc Tinh Thể / Crystag | Quang · Địa | Tinh Linh Hiếm đơn bậc | Ốc Đảo Suối Nước Nóng (Side Quest) |
| 024 | `aetherion` | Linh Điểu Phong Ấn / Aetherion | Quang · Lôi | Huyền Thoại Đỉnh Phong Ấn | Đỉnh Phong Ấn (Thu phục hậu phá đảo) |

---

## 5. Nhiệm vụ Chính & 6 Nhiệm vụ Phụ (Tăng chiều sâu khám phá)
- **Chuỗi 4 Nhiệm vụ Chính (`mq_01` → `mq_04`):** Dẫn dắt rõ ràng trên góc HUD (luôn biết mục tiêu kế tiếp ở đâu, không sợ lạc đường).
- **6 Nhiệm vụ Phụ (`sq_01` → `sq_06`):**
  1. *Chiếc Đèn Đom Đóm Thất Lạc* (Trạm Lửa Trại → tìm trong góc nhảy bậc đá ở Rừng Nấm, thưởng *Bùa Thảo Mộc*).
  2. *Nhà Sưu Tập Cổ Ngữ* (Thị Trấn Hải Đăng → mở đủ 6 Đá Cổ Ngữ / Quả Tinh Linh đầu tiên, thưởng *Giày Lướt Nhẹ* hoặc *Ngọc Aether Siêu Cấp ×5*).
  3. *Hương Trà Sương Sớm* (Quán Trà Hải Đăng → mang 3 Lá Sương từ Đèo Đá Dựng về pha trà, thưởng *Vòng Chia Sẻ EXP*).
  4. *Mốc Khảo Thát AetherDex (10 loài & 18 loài)* (Giáo sư Linh trao thưởng từ xa/tại Viện Nghiên Cứu).
  5. *Bí Ẩn Lộc Tinh Thể* (Ốc Đảo Suối Nước Nóng → triệu hồi và thu phục `#023 Crystag`).
  6. *Dư Âm Cổng Phương Bắc* (Mở sau khi phá đảo Phần 1 → tái đấu Aetherion để thu phục `#024` và kích hoạt bia đá chờ Phần 2).
