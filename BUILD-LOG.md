# BUILD LOG — Summit Pass (Akun 7, @climaxku)

makefun anchor 53d1b2c760027e8730e43a6ab639d26c1ca7557c round 34479531

- Sesi builder dimulai setelah buka (3 Des 2026 03:00 WIB). Repo: racing-summit-pass.
- Konsep: "Summit Pass — Mountain Time Trial", three.js low-poly 3D mountain pass time trial.
- Varian duel: 3D-A (three.js, utama) vs 2D-A (top-down peta gunung). Pemenang disalin ke game/ + screenshots/.
- Semua kode game ditulis dari nol di sesi ini. Vendor: three.min.js r160 (di bawah game/vendor/)
  dan vendor/makefun-game.ts (salinan kit tak berubah via cp).

## Duel tangga (§36) — 3D-A vs 2D-A, dua arah, lensa juri BEDAH.md
- 3D-A (three.js, game/): cover = trek gunung + coupe merah + ghost + HUD
  SEKTOR/SPLIT/FINISH/SPEED/WAKTU/GHOST GAP satu frame; feel kuat (chase-cam,
  FOV melebar, matahari sore, terowongan batu, gapura finis catur).
- 2D-A (top-down, variants/2d-a/): trek PALING terbaca (hairpin S jelas dari
  atas, kontras aspal-hijau tinggi), tapi datar: tanpa feel kecepatan,
  tanpa polish 3D, terlihat seperti peta bukan balapan.
- Verdict: 3D-A MENANG. Kriteria 1 lolos di keduanya (finish ditandai
  "FINISH 652m" di HUD + gapura di 03-finish.png); kriteria 3–4 (feel,
  polish, look) 3D-A menang jelas. 2D-A diparkir sebagai varian.
- H2H vs STARTER (Block Dodger, house game #2): 3D-A menang JELAS — game
  balap lengkap (trek + mobil + sektor + ghost + garis finis) vs game dodge
  2D yang bukan racing. Layak submit.
