# ADR 007: V3 Wide Panoramic 2.5D Painted Parallax & Articulated Skeletal Rig (Vertical Slice)

- Status: Proposed (Chờ Chủ dự án duyệt qua bản thử nghiệm Vertical Slice)
- Date: 2026-12-28
- Người đề xuất: PM / Agent (theo phản hồi trực tiếp của Chủ dự án sau V2)

## Context
Chủ dự án phản hồi bản V2 (`Three.js` low-poly cone trees + single-plane static sprite billboard + top-down ~44° camera) trông cứng, animation đòn đánh thô kệch, cây cối kém xa chất lượng hình concept Ori (`ori_character_redesign_1798450154478.jpg`). Chủ dự án yêu cầu:
1. **Làm 1 phần nhỏ (vertical slice)** có **animation đòn đánh mượt trước**, duyệt xong mới làm tiếp.
2. **Đổi góc nhìn gameplay sang góc rộng hơn** để thấy rõ chiều sâu rừng cổ và chuyển động nhân vật mềm mại.

## Options
1. **Option A (Đề xuất):** Góc nhìn **2.5D Side-Scroll Panoramic rộng** (`fov: 38°`, `Z = 21.5`, toggle sang cận cảnh `Z = 15.5` bằng phím `V`) kết hợp:
   - **Tài nguyên tranh vẽ hội họa đa lớp** theo phong cách *Ori and the Will of the Wisps* (nền rừng sâu, cây cổ thụ vặn xoắn phát sáng tách nền sạch có **GLSL shader gió đung đưa**, dương xỉ/nấm phát quang, quái *Shadow Briar*).
   - **Articulated 2.5D Skeletal Rig** (khớp đầu, mắt chớp, tai/sừng, thân, tay/chân, vũ khí) + **Verlet physics thật** cho đuôi dài (A/B), khăn lụa ánh sáng (B), áo choàng lá cổ ngữ (C), Wisp đàn hồi (A).
   - **Multi-phase attack animation** (`anticipation → swing → follow_through`) với **dải vệt kiếm smeared arc 3D mượt** & bóng dư ảnh Dash.
2. **Option B:** Giữ góc top-down V2 và chỉ tăng độ phân giải sprite tĩnh (vẫn không giải quyết được độ cứng animation và góc nhìn hẹp).

## Decision
Triển khai **Option A** dưới dạng **Vertical Slice thử nghiệm** trong `src/v3/` và `public/assets/v3/` (giữ nguyên toàn bộ `src/v2/` và test V1/V2). Chờ Chủ dự án trực tiếp chơi thử và duyệt trước khi mở rộng sang 12 ải chiến dịch.

## Consequences
- Thêm thư mục `public/assets/v3/` và module `src/v3/{domain,engine,app,styles}`.
- `src/v3/domain/**` giữ thuần TypeScript 100% (không import DOM hay Three.js).
- Khi `src/main.ts` tạm trỏ sang `V3SliceController` để Chủ dự án test trực tiếp trên GitHub Pages, toàn bộ mã và unit test V1/V2 vẫn còn nguyên để tham chiếu/khôi phục.
