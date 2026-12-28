> Status: Validated (2026-12-28)

# Tasks — Lát V2-1: Thế giới Rừng Cổ Three.js HD-2.5D & 3 Dạng Ori

- [x] **T1:** Thiết kế type thuần (`src/v2/domain/types.ts`) và cấu hình 3 dạng Ori (`src/v2/domain/forms.ts`) — AC-1, AC-4, AC-6.
- [x] **T2:** Viết unit test đỏ (`tests/unit/v2-forms-and-combat.spec.ts`) kiểm chứng đủ AC-1..AC-6.
- [x] **T3:** Hiện thực mô phỏng chiến đấu thuần (`src/v2/domain/combatSim.ts`): di chuyển 360°, va chạm cột đá/biên, combo 3 đòn, Dash i-frames, Skill 1/2, chuyển dạng, Wisp projectile — AC-1..AC-6.
- [x] **T4:** Hiện thực generator texture hội họa `512×512` (`src/v2/engine/paintedSprites.ts`) cho 3 dạng Ori A/B/C + 4 loài quái + 4 Boss (color + emissive + lớp động) — AC-7. *(Độc lập, khác file với T3)*
- [x] **T5:** Hiện thực `src/v2/engine/threeWorldRenderer.ts` (`WebGLRenderer`, ~44° camera, `FogExp2`, moonbeam, dynamic lights, `UnrealBloomPass`, swaying trees, mist, puddles, spores, slash ribbons, afterimages, telegraphs, fallback an toàn) — AC-7.
- [x] **T6:** Chạy `npm run typecheck` và `npm test` đảm bảo xanh hoàn toàn.
