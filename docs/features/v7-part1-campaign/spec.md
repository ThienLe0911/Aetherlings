> Status: Approved (2026-12-29 — Ủy quyền bởi Chủ dự án)

# Spec Mẹ — Aetherlings Phần 1: *Khúc Hát Rừng Cổ* (>1 giờ chơi)

## Goal
Mở rộng Vertical Slice V7.0.1 thành **Phần 1 hoàn chỉnh (60–90+ phút chơi)** mang tinh thần *Ori*: khám phá liên thông **5 vùng đất** khác nhau, điều khiển **2 dạng nhân vật đã chốt (`Nguyệt Linh [1]` & `Hộ Vệ Rừng [2]`)**, mở khóa **4 kỹ năng cổ ngữ**, thu thập **12 Mảnh Linh Hồn** & **15 Bia Ký Ức**, chinh phục **3 Boss nhiều pha**, lưu/tải tiến trình an toàn (`schemaVersion: 2`) và chừa sẵn **Cổng Biển Sương** cho Phần 2.

## Business Context
Chủ dự án đã chốt:
- Giữ gọn đúng **2 dạng nhân vật đã ưng ý**: `[1] Nguyệt Linh` (KAI ánh trăng, nhanh nhẹn + Wisp tự bắn) và `[2] Hộ Vệ Rừng` (KAI giáp rêu ngọc, đòn nặng phá tường gai). **Gỡ bỏ hoàn toàn Phượng Linh (`fox`).**
- Chuyển thẳng sang mở rộng **Phần 1 > 1 giờ chơi**, chia thành 5 lát cắt nhỏ, mỗi lát đều giao được, test được và rollback độc lập.

## User Stories
- Là người chơi, tôi muốn khám phá 5 vùng sinh thái nối tiếp nhau (Rừng Cổ → Hang Nấm Ngầm → Đầm Sương → Đỉnh Rễ Trời → Thánh Địa Cội Nguồn), mỗi vùng có màu sắc, ánh sáng và câu đố riêng.
- Là người chơi, tôi muốn tiến trình (vị trí Đền Trăng, Mảnh Linh Hồn, Tinh Hoa, cấp nâng cấp, Bia Ký Ức, Boss đã hạ, thời gian chơi) được tự động lưu và khôi phục trọn vẹn khi tải lại trang.
- Là người chơi, tôi muốn dùng Tinh Hoa (Essence) thu được từ quái để nâng cấp `Sinh Lực`, `Công Kích`, `Linh Hỏa`, `Lướt Nhanh` ngay tại Đền Nâng Cấp.

## Luồng tổng & 5 Vùng Phần 1
1. **`ancient_canopy` — Thung Lũng Cổ Thụ** *(10–15p)*: Tường gai bí mật, 3 Ấn Linh Hồn, 3 Mảnh Linh Hồn, Đền Trăng Ánh Trăng & Đền Thánh Địa, 3 Bia Ký Ức, Cổng Cổ Ngữ.
2. **`fungal_caverns` — Hang Nấm Phát Quang** *(12–18p)*: Địa hình ngầm tối với Nấm Bật tầng cao, quái Dơi/Nấm Bào Tử, **Boss #1: Hộ Vệ Rễ Gai**. Mở khóa kỹ năng **`shadow_dash` (Lướt Bóng Xuyên Gai)**.
3. **`misty_marsh` — Đầm Lầy Sương Độc** *(12–18p)*: Cột gió nâng, nước sương làm chậm, quái Sói Đầu Đàn & Pháp Sư Sương, **Boss #2: Ảnh Sói Nguyên Thủy**. Mở khóa **`spirit_slam` (Dậm Địa Phá Đá)**.
4. **`skyroot_spire` — Tháp Rễ Chọc Trời** *(15–20p)*: Hành trình leo dọc `Wall-Jump` & cột gió qua các tầng mây đêm, mở khóa **`star_flare` (Quang Cầu Bùng Nổ)**.
5. **`elderwood_sanctum` — Thánh Địa Cội Nguồn** *(10–15p)*: Hầm cổ tự + **Boss Cuối #3: Thực Thể Bóng Đêm Cổ Đại** (3 pha). Khai mở **Cổng Biển Sương** (hook sẵn cho Phần 2).

## Quy tắc nghiệp vụ dùng chung
- `src/v4/domain/**` thuần TypeScript 100% (không DOM, không Three.js).
- Mọi dữ liệu UI hiển thị XSS-safe (`createElement` + `textContent`).
- Dữ liệu lưu dùng `schemaVersion: 2`, khóa `aetherlings_v7_save_v2`; gặp JSON hỏng phải tự fallback về mặc định an toàn, không bao giờ crash.
- Bỏ hoàn toàn `fox` (`Phượng Linh`) khỏi code, UI, test và asset.

## Danh sách 5 lát cắt & thứ tự giao
| Lát | Mục tiêu 1 dòng | Phụ thuộc | Trạng thái |
|---|---|---|---|
| **slice-1-two-forms-save-hud** | Gỡ Phượng Linh, khóa 2 dạng + Save/Load `v2`, Đền Trăng, Mảnh Linh Hồn, Tinh Hoa & Modal Bản Đồ/Nâng Cấp/Nhật Ký | — | `Done (V7.2.1)` |
| **slice-2-multi-region-caverns** | Engine chuyển vùng liền mạch + Vùng 2 Hang Nấm Phát Quang + Quái mới + Boss #1 | `slice-1` | `Done (V7.3)` |
| **slice-3-marsh-spire** | Vùng 3 Đầm Lầy Sương Độc + Boss #2 + Vùng 4 Tháp Rễ Chọc Trời + Linh Lực/Choáng/Ngọc Cổ Ngữ | `slice-2` | `Done (V7.4)` |
| **slice-4-sanctum-finale-boss** | Vùng 5 Thánh Địa Cội Nguồn + Boss Cuối #3 (3 pha) + Cổng Biển Sương (Part 2 hook) | `slice-3` | `Done (V7.5)` |
| **slice-5-polish-qa-release** | Live Minimap (`?`), Title Screen live, Màn kết Phần 1, E2E xuyên 5 vùng & release | `slice-4` | `Done (V7.5)` |

## Out Of Scope (Phần 1)
Phần 2 (Biển Sương), Multiplayer, Cloud Save backend, lồng tiếng nhân vật.
