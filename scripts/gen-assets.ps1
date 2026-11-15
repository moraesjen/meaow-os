# Gera os assets pixel-art do app: emoticons MSN, estampas das notas, adesivos prontos e ícones PWA.
# Uso (Windows PowerShell):  powershell -ExecutionPolicy Bypass -File scripts/gen-assets.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$pub = Join-Path $root 'public'

$src = @'
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Imaging;

public class Px {
  public int W, H;
  public Color[,] P;
  public Px(int w, int h) { W = w; H = h; P = new Color[w, h]; for (int x = 0; x < w; x++) for (int y = 0; y < h; y++) P[x, y] = Color.Transparent; }
  public static Color C(string hex) { return ColorTranslator.FromHtml(hex); }
  public static Color Mix(Color a, Color b, double t) { return Color.FromArgb(255, Cl(a.R + (b.R - a.R) * t), Cl(a.G + (b.G - a.G) * t), Cl(a.B + (b.B - a.B) * t)); }
  static int Cl(double v) { return (int)Math.Max(0, Math.Min(255, Math.Round(v))); }
  public void S(int x, int y, Color c) { if (x >= 0 && y >= 0 && x < W && y < H) P[x, y] = c; }
  public Color G(int x, int y) { return (x >= 0 && y >= 0 && x < W && y < H) ? P[x, y] : Color.Transparent; }
  public void Rect(int x, int y, int w, int h, Color c) { for (int i = 0; i < w; i++) for (int j = 0; j < h; j++) S(x + i, y + j, c); }
  public void Disc(double cx, double cy, double r, Color c) { for (int x = 0; x < W; x++) for (int y = 0; y < H; y++) { double dx = x + .5 - cx, dy = y + .5 - cy; if (dx * dx + dy * dy <= r * r) S(x, y, c); } }
  public void Ellipse(double cx, double cy, double rx, double ry, Color c) { for (int x = 0; x < W; x++) for (int y = 0; y < H; y++) { double dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) S(x, y, c); } }
  public void Line(int x0, int y0, int x1, int y1, Color c) {
    int dx = Math.Abs(x1 - x0), dy = -Math.Abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, e = dx + dy;
    while (true) { S(x0, y0, c); if (x0 == x1 && y0 == y1) break; int e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx; } if (e2 <= dx) { e += dx; y0 += sy; } }
  }
  public void Grid(string[] g, int ox, int oy, Dictionary<char, Color> pal) {
    for (int j = 0; j < g.Length; j++) for (int i = 0; i < g[j].Length; i++) {
      char ch = g[j][i];
      if (ch == '.') continue;
      Color c;
      if (pal.TryGetValue(ch, out c)) S(ox + i, oy + j, c);
    }
  }
  public void Save(string path, int scale) {
    using (Bitmap b = new Bitmap(W * scale, H * scale, PixelFormat.Format32bppArgb)) {
      for (int x = 0; x < W * scale; x++) for (int y = 0; y < H * scale; y++) b.SetPixel(x, y, P[x / scale, y / scale]);
      b.Save(path, ImageFormat.Png);
    }
  }
}

public static class Gen {
  static Color K = Color.Black, Wt = Color.White;

  // =================== EMOTICONS MSN (32x32) ===================
  static Px Ball(string baseHex, string darkHex) {
    Px p = new Px(32, 32);
    Color bs = Px.C(baseHex), dk = Px.C(darkHex);
    double cx = 16, cy = 16, r = 14.5;
    for (int x = 0; x < 32; x++) for (int y = 0; y < 32; y++) {
      double dx = x + .5 - cx, dy = y + .5 - cy, d = Math.Sqrt(dx * dx + dy * dy);
      if (d > r) continue;
      if (d > r - 1.3) { p.S(x, y, dk); continue; }
      double shade = (dx * 0.45 + dy * 0.75) / r;
      p.S(x, y, shade < 0 ? Px.Mix(bs, Wt, -shade * 0.45) : Px.Mix(bs, dk, shade * 0.55));
    }
    for (int x = 0; x < 32; x++) for (int y = 0; y < 32; y++) {
      double ex = (x + .5 - 12) / 7.0, ey = (y + .5 - 8.5) / 3.6;
      if (ex * ex + ey * ey <= 1) p.S(x, y, Px.Mix(p.G(x, y), Wt, 0.75 - (ey + 1) * 0.2));
    }
    return p;
  }
  static void Eyes(Px p) { p.Rect(10, 11, 3, 4, K); p.Rect(19, 11, 3, 4, K); p.S(10, 11, Wt); p.S(19, 11, Wt); }
  static void Smile(Px p, Color c, int x0, int x1, double depth, int baseY) {
    double mid = (x0 + x1 + 1) / 2.0, half = (x1 - x0 + 1) / 2.0;
    for (int x = x0; x <= x1; x++) { double u = (x + .5 - mid) / half; int y = (int)Math.Round(baseY + (1 - u * u) * depth); p.S(x, y, c); p.S(x, y + 1, c); }
  }
  static void Frown(Px p, Color c) { for (int x = 10; x <= 21; x++) { double u = (x + .5 - 16) / 6.0; int y = (int)Math.Round(24 - (1 - u * u) * 3); p.S(x, y, c); p.S(x, y + 1, c); } }

  public static void Emoticons(string dir) {
    Color mouth = Px.C("#5a2a00");
    Px p;
    p = Ball("#ffd21f", "#c27a00"); Eyes(p); Smile(p, mouth, 9, 22, 4, 18); p.Save(dir + "/msn-feliz.png", 1);
    p = Ball("#ffd21f", "#c27a00"); Eyes(p); Frown(p, mouth); p.Rect(22, 15, 2, 4, Px.C("#3aa0ff")); p.S(22, 15, Wt); p.Save(dir + "/msn-triste.png", 1);
    // calma ^-^ : olhos fechados em arco, sorriso pequeno, bochechas
    p = Ball("#ffd21f", "#c27a00");
    int[] arc = { 2, 1, 0, 0, 1, 2 };
    for (int i = 0; i < 6; i++) { p.S(8 + i, 11 + arc[i], K); p.S(8 + i, 12 + arc[i], K); p.S(18 + i, 11 + arc[i], K); p.S(18 + i, 12 + arc[i], K); }
    p.Ellipse(8.5, 17.5, 2.2, 1.2, Px.C("#ff9cb5")); p.Ellipse(23.5, 17.5, 2.2, 1.2, Px.C("#ff9cb5"));
    Smile(p, mouth, 12, 19, 2, 20);
    p.Save(dir + "/msn-calma.png", 1);
    p = Ball("#ff5040", "#8a0d00"); p.Rect(10, 13, 3, 3, K); p.Rect(19, 13, 3, 3, K);
    p.Line(8, 9, 13, 12, K); p.Line(8, 10, 13, 13, K); p.Line(23, 9, 18, 12, K); p.Line(23, 10, 18, 13, K); Frown(p, K); p.Save(dir + "/msn-raiva.png", 1);
  }

  // =================== PATTERNS / ÍCONES ===================
  public static void Patterns(string dir) {
    Px p = new Px(32, 32); Color br = Px.C("#c08a62"), lt = Px.C("#f2d2b4");
    int[][] pos = { new int[] { 8, 9 }, new int[] { 24, 25 } };
    foreach (int[] o in pos) {
      p.Disc(o[0] - 4, o[1] - 4, 2.2, br); p.Disc(o[0] + 4, o[1] - 4, 2.2, br); p.Disc(o[0], o[1], 5, br); p.Disc(o[0], o[1] + 2, 2.2, lt);
      p.S(o[0] - 2, o[1] - 1, K); p.S(o[0] + 2, o[1] - 1, K); p.S(o[0], o[1] + 1, K);
    }
    p.Save(dir + "/pattern-ursos.png", 2);
    p = new Px(32, 32);
    int[][] fl = { new int[] { 8, 8, 0 }, new int[] { 24, 22, 1 } };
    foreach (int[] o in fl) {
      Color pc = o[2] == 0 ? Px.C("#ff8fb8") : Px.C("#c9a2ff");
      p.Disc(o[0], o[1] - 3, 2, pc); p.Disc(o[0] + 3, o[1], 2, pc); p.Disc(o[0], o[1] + 3, 2, pc); p.Disc(o[0] - 3, o[1], 2, pc); p.Disc(o[0], o[1], 1.6, Px.C("#ffd84a"));
    }
    p.Rect(20, 6, 3, 2, Px.C("#7ccf6a")); p.Rect(5, 24, 3, 2, Px.C("#7ccf6a"));
    p.Save(dir + "/pattern-floral.png", 2);

    // lavanda: estrelinhas e brilhos
    p = new Px(32, 32);
    string[] star = { "..X..", ".XXX.", "XXXXX", ".XXX.", "..X.." };
    p.Grid(star, 4, 5, new Dictionary<char, Color> { { 'X', Px.C("#a98bf0") } });
    p.Grid(star, 20, 19, new Dictionary<char, Color> { { 'X', Px.C("#f59ad0") } });
    Color sp = Px.C("#c9b6f7");
    p.S(17, 6, sp); p.S(27, 11, sp); p.S(6, 25, sp); p.S(12, 15, sp); p.S(29, 28, sp);
    p.Save(dir + "/pattern-lavanda.png", 2);

    // menta: folhinhas de hortelã
    p = new Px(32, 32);
    string[] leaf = { "...X...", "..XGX..", ".XGGGX.", "XGGLGGX", ".XGGGX.", "..XGX..", "...S..." };
    p.Grid(leaf, 4, 3, new Dictionary<char, Color> { { 'X', Px.C("#4fae7c") }, { 'G', Px.C("#8fdcb0") }, { 'L', Px.C("#c9f2da") }, { 'S', Px.C("#4fae7c") } });
    p.Grid(leaf, 20, 18, new Dictionary<char, Color> { { 'X', Px.C("#5cbf8a") }, { 'G', Px.C("#a6e6c2") }, { 'L', Px.C("#d9f7e6") }, { 'S', Px.C("#5cbf8a") } });
    Color mdot = Px.C("#b5e9cc");
    p.S(23, 6, mdot); p.S(9, 22, mdot); p.S(15, 13, mdot); p.S(29, 29, mdot);
    p.Save(dir + "/pattern-menta.png", 2);

    // pêssego: coraçõezinhos
    p = new Px(32, 32);
    string[] heart = { ".XX.XX.", "XXXXXXX", "XXXXXXX", ".XXXXX.", "..XXX..", "...X..." };
    p.Grid(heart, 3, 5, new Dictionary<char, Color> { { 'X', Px.C("#ff9a7a") } });
    p.Grid(heart, 19, 19, new Dictionary<char, Color> { { 'X', Px.C("#ffb0a0") } });
    Color dot = Px.C("#ffc7b5");
    p.S(22, 7, dot); p.S(8, 24, dot); p.S(14, 14, dot); p.S(28, 2, dot);
    p.Save(dir + "/pattern-pessego.png", 2);
  }

  // =================== ADESIVOS PRONTOS (16x16, salvos em 32x32) ===================
  static void Sticker(string dir, string name, string[] g, Dictionary<char, Color> pal) {
    Px p = new Px(16, 16);
    p.Grid(g, 0, (16 - g.Length) / 2, pal);
    p.Save(dir + "/" + name + ".png", 2);
  }

  public static void Stickers(string dir) {
    Color k = Px.C("#1a1020");
    Sticker(dir, "coracao", new string[] {
      "..KKK.....KKK...",
      ".KPPPK...KPPPK..",
      "KPWWPPK.KPPPPPK.",
      "KPWPPPPKPPPPPPK.",
      "KPPPPPPPPPPPPPK.",
      "KPPPPPPPPPPPPPK.",
      ".KPPPPPPPPPPPK..",
      "..KPPPPPPPPPK...",
      "...KPPPPPPPK....",
      "....KPPPPPK.....",
      ".....KPPPK......",
      "......KPK.......",
      ".......K........" }, new Dictionary<char, Color> { { 'K', k }, { 'P', Px.C("#ff4f7a") }, { 'W', Wt } });
    Sticker(dir, "estrela", new string[] {
      ".......K........",
      "......KYK.......",
      "......KYK.......",
      ".....KYYYK......",
      "KKKKKKYYYKKKKKK.",
      ".KYYYYYYYYYYYK..",
      "..KYYWWYYYYYK...",
      "...KYWYYYYYK....",
      "...KYYYYYYYK....",
      "..KYYYYKYYYYK...",
      "..KYYYK.KYYYK...",
      ".KYYK.....KYYK..",
      ".KKK.......KKK.." }, new Dictionary<char, Color> { { 'K', k }, { 'Y', Px.C("#ffd84a") }, { 'W', Wt } });
    Sticker(dir, "laco", new string[] {
      ".KKK.......KKK..",
      "KPPPKK...KKPPPK.",
      "KPWPPPK.KPPPPPK.",
      "KPPPPPPKPPPPPPK.",
      "KPPPPPKKKPPPPPK.",
      "KPPPPKDDDKPPPPK.",
      "KPPPPKDDDKPPPPK.",
      "KPPPPPKKKPPPPPK.",
      "KPPPPPPKPPPPPPK.",
      "KPPPPPK.KPPPPPK.",
      ".KPPKK...KKPPK..",
      ".KKK.......KKK.." }, new Dictionary<char, Color> { { 'K', k }, { 'P', Px.C("#ff8ab8") }, { 'D', Px.C("#d94a85") }, { 'W', Wt } });
    Sticker(dir, "gatinho", new string[] {
      ".KK.........KK..",
      ".KPK.......KPK..",
      ".KWPK.....KPWK..",
      ".KWWKKKKKKKWWK..",
      "KWWWWWWWWWWWWWK.",
      "KWWWWWWWWWWWWWK.",
      "KWWKKWWWWWKKWWK.",
      "KWWKKWWWWWKKWWK.",
      "KWWWWWWPWWWWWWK.",
      "KWPWWWKWKWWWPWK.",
      "KWWWWWWKWWWWWWK.",
      ".KWWWWWWWWWWWK..",
      "..KKKKKKKKKKK..." }, new Dictionary<char, Color> { { 'K', k }, { 'W', Wt }, { 'P', Px.C("#ff9cc6") } });
    Sticker(dir, "flor", new string[] {
      ".....KKK........",
      "....KPPPK.......",
      "..KKKPPPKKK.....",
      ".KPPKPPPKPPK....",
      ".KPPPKYKPPPK....",
      "..KKKYYYKKK.....",
      ".KPPPKYKPPPK....",
      ".KPPKPPPKPPK....",
      "..KKKPPPKKK.....",
      "....KPPPK.......",
      ".....KGK........",
      "..KK.KGK.KK.....",
      ".KGGKKGKKGGK....",
      "..KKGGGGGKK.....",
      ".....KGK........",
      ".....KKK........" }, new Dictionary<char, Color> { { 'K', k }, { 'P', Px.C("#ffb3d1") }, { 'Y', Px.C("#ffd84a") }, { 'G', Px.C("#6fcf5f") } });
    Sticker(dir, "brilho", new string[] {
      ".......K........",
      "......KYK.......",
      "......KYK.......",
      "......KYK.......",
      ".....KYWYK......",
      "KKKKKYWWWYKKKKK.",
      "KYYYYWWWWWYYYYK.",
      "KKKKKYWWWYKKKKK.",
      ".....KYWYK......",
      "......KYK.......",
      "......KYK.......",
      "......KYK.......",
      ".......K........" }, new Dictionary<char, Color> { { 'K', k }, { 'Y', Px.C("#ffe66b") }, { 'W', Wt } });
    Sticker(dir, "nuvem", new string[] {
      ".....KKKK.......",
      "....KWWWWK......",
      "..KKWWWWWWKKK...",
      ".KWWWWWWWWWWWK..",
      "KWWWWWWWWWWWWWK.",
      "KWWWWWWWWWWWBWK.",
      "KWWWWWWWWWWBBWK.",
      ".KBWWWWWWWBBBK..",
      "..KKKKKKKKKKK..." }, new Dictionary<char, Color> { { 'K', k }, { 'W', Wt }, { 'B', Px.C("#bfe3ff") } });
    Sticker(dir, "morango", new string[] {
      "....KK.KK.......",
      "...KGGKGGK......",
      "..KGGGGGGGK.....",
      ".KRRKGGGKRRK....",
      "KRRRRKKKRRRRK...",
      "KRWRRRRRRRRRK...",
      "KRRRYRRRYRRRK...",
      ".KRRRRRRRRRK....",
      ".KRRYRRRYRRK....",
      "..KRRRRRRRK.....",
      "...KRRYRRK......",
      "....KRRRK.......",
      ".....KKK........" }, new Dictionary<char, Color> { { 'K', k }, { 'R', Px.C("#ff4f5e") }, { 'G', Px.C("#5fbf4f") }, { 'Y', Px.C("#ffe08a") }, { 'W', Wt } });
  }

  public static void Icons(string dir) {
    Px p = new Px(32, 32); p.Rect(0, 0, 32, 32, Px.C("#FFD1DC")); p.Rect(4, 4, 24, 24, K); p.Rect(5, 5, 22, 22, Wt);
    string[] h = { ".XX..XX.", "XXXXXXXX", "XXXXXXXX", "XXXXXXXX", ".XXXXXX.", "..XXXX..", "...XX..." };
    for (int j = 0; j < h.Length; j++) for (int i = 0; i < 8; i++) if (h[j][i] == 'X') p.Rect(8 + i * 2, 9 + j * 2, 2, 2, Px.C("#39ff14"));
    p.Save(dir + "/icon-192.png", 6); p.Save(dir + "/icon-512.png", 16);
  }
}
'@

Add-Type -TypeDefinition $src -ReferencedAssemblies System.Drawing

# limpa assets de versões antigas (criador de avatar e emoticons fora do set)
$oldAvatar = Join-Path $pub 'avatar'
if (Test-Path $oldAvatar) { Remove-Item $oldAvatar -Recurse -Force }
foreach ($old in 'apaixonada', 'cool', 'piscada', 'sono', 'surpresa') { $f = Join-Path $pub "msn-$old.png"; if (Test-Path $f) { Remove-Item $f -Force } }

$stk = Join-Path $pub 'stickers'
New-Item -ItemType Directory -Force $stk | Out-Null

[Gen]::Emoticons($pub)
[Gen]::Patterns($pub)
[Gen]::Stickers($stk)
[Gen]::Icons($pub)
Write-Output "assets gerados em $pub"
