# Gera os assets pixel-art do app: humores (carinhas rosa), estampas das notas, adesivos prontos e o ícone
# do gatinho (PWA em public/, tela de abertura em assets/logo.png e ícone do APK em android-res/).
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
  // tinta dos traços: ameixa (o app não usa preto)
  static Color K = Px.C("#55303F"), Wt = Color.White;

  // =================== HUMORES (32x32): carinhas rosa fofas, traços ameixa ===================
  static readonly Color Traco = Px.C("#4E2B3B"), Bochecha = Px.C("#F59AB4"), Lagrima = Px.C("#8CC8F0"), Lingua = Px.C("#F0708C");
  static int Esp(int c) { return 31 - c; } // espelho: o rosto é centralizado em 16
  static void Run(Px p, Color c, int y, int x0, int x1) { for (int x = x0; x <= x1; x++) p.S(x, y, c); }
  static void Dots(Px p, Color c, int y, params int[] xs) { foreach (int x in xs) p.S(x, y, c); }
  // desenha do lado esquerdo e repete espelhado no direito
  static void Sym(Px p, Color c, int y, int x0, int x1) { Run(p, c, y, x0, x1); Run(p, c, y, Esp(x1), Esp(x0)); }
  static void SymDots(Px p, Color c, int y, params int[] xs) { foreach (int x in xs) { p.S(x, y, c); p.S(Esp(x), y, c); } }
  // rosto: círculo de pele com contorno de 1px um tom mais escuro
  static Px Rosto(string pele, string contorno) {
    Px p = new Px(32, 32);
    bool[,] m = new bool[32, 32];
    for (int x = 0; x < 32; x++) for (int y = 0; y < 32; y++) { double dx = x + .5 - 16, dy = y + .5 - 16; m[x, y] = dx * dx + dy * dy <= 14.5 * 14.5; }
    Color cp = Px.C(pele), cc = Px.C(contorno);
    for (int x = 1; x < 31; x++) for (int y = 1; y < 31; y++) {
      if (!m[x, y]) continue;
      bool borda = !m[x - 1, y] || !m[x + 1, y] || !m[x, y - 1] || !m[x, y + 1];
      p.S(x, y, borda ? cc : cp);
    }
    return p;
  }

  public static void Humores(string dir) {
    Px p;
    // feliz: olhos ◠ rindo, boca aberta, bochechas
    p = Rosto("#FDD5E0", "#EBA0B8");
    Sym(p, Traco, 15, 9, 11); SymDots(p, Traco, 16, 8, 12);
    Run(p, Traco, 20, 14, 17); Dots(p, Traco, 21, 14, 17); Dots(p, Lingua, 21, 15, 16); Dots(p, Traco, 22, 15, 16);
    Sym(p, Bochecha, 18, 5, 7); Sym(p, Bochecha, 19, 5, 7);
    p.Save(dir + "/humor-feliz.png", 1);
    // raiva: sobrancelhas franzidas, olhos meia-lua, boca ^ e a veia de bravo
    p = Rosto("#FBC3CE", "#E58CA4");
    Sym(p, Traco, 12, 5, 7); Sym(p, Traco, 13, 8, 10); Sym(p, Traco, 14, 11, 13);
    Sym(p, Traco, 15, 9, 10); Sym(p, Traco, 16, 8, 12); Sym(p, Traco, 17, 8, 12); Sym(p, Traco, 18, 8, 12); Sym(p, Traco, 19, 9, 11);
    Dots(p, Traco, 21, 15, 16); Dots(p, Traco, 22, 14, 17); Dots(p, Traco, 23, 13, 18);
    Dots(p, Traco, 6, 22, 24); Dots(p, Traco, 7, 21, 22, 24, 25); Dots(p, Traco, 9, 21, 22, 24, 25); Dots(p, Traco, 10, 22, 24);
    p.Save(dir + "/humor-raiva.png", 1);
    // triste: sobrancelhas preocupadas, olhos com brilho, lágrima
    p = Rosto("#ECDCF4", "#C3A9D6");
    SymDots(p, Traco, 11, 11, 12); SymDots(p, Traco, 12, 9, 10); SymDots(p, Traco, 13, 7, 8);
    Sym(p, Traco, 15, 9, 11); Sym(p, Traco, 16, 8, 12); Sym(p, Traco, 17, 8, 12); Sym(p, Traco, 18, 9, 11);
    p.S(9, 16, Wt); p.S(20, 16, Wt);
    Run(p, Traco, 22, 14, 17); Dots(p, Traco, 23, 13, 18);
    Dots(p, Lagrima, 19, 8); Dots(p, Lagrima, 20, 7, 8); Dots(p, Lagrima, 21, 7, 8);
    p.Save(dir + "/humor-triste.png", 1);
    // calma: olhos fechados ◡, sorrisinho, bochechas
    p = Rosto("#FCE1D8", "#EDB09E");
    SymDots(p, Traco, 16, 8, 12); Sym(p, Traco, 17, 9, 11);
    Dots(p, Traco, 21, 14, 17); Dots(p, Traco, 22, 15, 16);
    Sym(p, Bochecha, 19, 5, 7); Sym(p, Bochecha, 20, 5, 7);
    p.Save(dir + "/humor-calma.png", 1);
    // entediada: pálpebra caída e boca reta
    p = Rosto("#EEDFE5", "#C9AEBA");
    Sym(p, Traco, 16, 8, 12); Sym(p, Traco, 17, 9, 11);
    Run(p, Traco, 22, 14, 17);
    p.Save(dir + "/humor-entediada.png", 1);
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
    Color k = Px.C("#55303F"); // contorno ameixa (nada de preto)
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

    // ---- estilo OS antigo: cartinha, cursor, disquete, balão, pasta, game boy, bolo, ursinho, cd e janelinha ----
    Color rosa = Px.C("#ffb3cf"), rosaClaro = Px.C("#ffe6f0"), pink = Px.C("#ff8fb5"), coracao = Px.C("#ff4f7a"), lilas = Px.C("#c9b2db");
    Sticker(dir, "cartinha", new string[] {
      "KKKKKKKKKKKKKKK",
      "KPCCCCCCCCCCCPK",
      "KCPCCCCCCCCCPCK",
      "KCCPCCCCCCCPCCK",
      "KCCCPCCCCCPCCCK",
      "KCCCCDDCDDCCCCK",
      "KCCCCDDDDDCCCCK",
      "KCCCCCDDDCCCCCK",
      "KCCCCCCDCCCCCCK",
      "KCCCCCCCCCCCCCK",
      "KKKKKKKKKKKKKKK" }, new Dictionary<char, Color> { { 'K', k }, { 'C', Px.C("#fff3d6") }, { 'P', pink }, { 'D', coracao } });
    Sticker(dir, "cursor", new string[] {
      "..K..........",
      "..KK.........",
      "..KQK........",
      "..KQQK.......",
      "..KQQQK......",
      "..KQQQQK.....",
      "..KQQQQQK....",
      "..KQQQQQQK...",
      "..KQQQQQQQK..",
      "..KQQQQQQQQK.",
      "..KQQQQQKKKKK",
      "..KQQKQQK....",
      "..KQK.KQQK...",
      "..KK..KQQK...",
      ".......KQQK..",
      "........KK..." }, new Dictionary<char, Color> { { 'K', k }, { 'Q', Px.C("#ffd1e3") } });
    Sticker(dir, "disquete", new string[] {
      ".KKKKKKKKKKKK..",
      ".KPPKGGGGKGKPK.",
      ".KPPKGGGGKGKPPK",
      ".KPPKGGGGKGKPPK",
      ".KPPKKKKKKKKPPK",
      ".KPPPPPPPPPPPPK",
      ".KPWWWWWWWWWWPK",
      ".KPWWWDDWDDWWPK",
      ".KPWWWDDDDDWWPK",
      ".KPWWWWDDDWWWPK",
      ".KPWWWWWDWWWWPK",
      ".KPWWWWWWWWWWPK",
      ".KKKKKKKKKKKKKK" }, new Dictionary<char, Color> { { 'K', k }, { 'P', rosa }, { 'G', Px.C("#e6ddf5") }, { 'W', Wt }, { 'D', coracao } });
    Sticker(dir, "balao", new string[] {
      "...KKKKKKKKK...",
      "..KWWWWWWWWWK..",
      ".KWWWWWWWWWWWK.",
      "KWWWWDDWDDWWWWK",
      "KWWWDDDDDDDWWWK",
      "KWWWDDDDDDDWWWK",
      "KWWWWDDDDDWWWWK",
      ".KWWWWDDDWWWWK.",
      "..KWWWWDWWWWK..",
      "...KWKKKKKKK...",
      "..KWK..........",
      "..KK..........." }, new Dictionary<char, Color> { { 'K', k }, { 'W', Wt }, { 'D', coracao } });
    Sticker(dir, "pasta", new string[] {
      "KKKKKK.........",
      "KPPPPPKKKKKKKK.",
      "KPPPPPPPPPPPPPK",
      "KKKKKKKKKKKKKKK",
      "KQQQQQQQQQQQQQK",
      "KQQQQDDQDDQQQQK",
      "KQQQQDDDDDQQQQK",
      "KQQQQQDDDQQQQQK",
      "KQQQQQQDQQQQQQK",
      "KQQQQQQQQQQQQQK",
      "KKKKKKKKKKKKKKK" }, new Dictionary<char, Color> { { 'K', k }, { 'P', rosa }, { 'Q', Px.C("#ffd6e5") }, { 'D', coracao } });
    Sticker(dir, "gameboy", new string[] {
      "..KKKKKKKKKKK",
      "..KPPPPPPPPPK",
      "..KPKKKKKKKPK",
      "..KPKGGGGGKPK",
      "..KPKGWGGGKPK",
      "..KPKGGGGGKPK",
      "..KPKKKKKKKPK",
      "..KPPPPPPPPPK",
      "..KPPKPPPPDPK",
      "..KPKKKPPDPPK",
      "..KPPKPPPPPPK",
      "..KPPPPPPPPPK",
      "..KPPPPPPLPLK",
      "..KKKKKKKKKKK" }, new Dictionary<char, Color> { { 'K', k }, { 'P', Px.C("#ffc2d9") }, { 'G', Px.C("#d6efd9") }, { 'W', Wt }, { 'D', coracao }, { 'L', pink } });
    Sticker(dir, "bolo", new string[] {
      "......KGK......",
      ".....KDDDK.....",
      ".....KDWDK.....",
      "..KKKKKKKKKKK..",
      ".KCCCCCCCCCCCK.",
      "KCCPCCCPCCCPCCK",
      "KPPPPPPPPPPPPPK",
      "KYYYYYYYYYYYYYK",
      "KDDDDDDDDDDDDDK",
      "KYYYYYYYYYYYYYK",
      "KKKKKKKKKKKKKKK",
      ".KLLLLLLLLLLLK.",
      "..KKKKKKKKKKK.." }, new Dictionary<char, Color> { { 'K', k }, { 'C', Px.C("#fff3d6") }, { 'P', pink }, { 'Y', Px.C("#ffe08a") }, { 'D', Px.C("#ff4f5e") }, { 'G', Px.C("#5fbf4f") }, { 'L', Px.C("#d9c8ec") }, { 'W', Wt } });
    Sticker(dir, "ursinho", new string[] {
      "..KKK.....KKK.",
      ".KPQPK...KPQPK",
      ".KPPPKKKKKPPPK",
      "..KPPPPPPPPPK.",
      ".KPPPPPPPPPPPK",
      ".KPPKPPPPPKPPK",
      ".KPPPPQQQPPPPK",
      ".KPDPPQKQPPDPK",
      "..KPPPQQQPPPK.",
      "...KKKKKKKKK.." }, new Dictionary<char, Color> { { 'K', k }, { 'P', Px.C("#ffc2d9") }, { 'Q', Px.C("#fff0f5") }, { 'D', pink } });
    Sticker(dir, "cd", new string[] {
      ".....KKKKKK....",
      "...KKLLLLLLKK..",
      "..KLLWWLLLLLLK.",
      "..KLWWLLLLLLLK.",
      ".KLLWLLLLLLBBLK",
      ".KLLLLLKKLLLBLK",
      ".KLLLLK..KLLLLK",
      ".KLLLLK..KLLLLK",
      ".KLBLLLKKLLLLLK",
      ".KLBBLLLLLLPLLK",
      "..KLLLLLLLPPLK.",
      "..KLLLLLLLLWLK.",
      "...KKLLLLLLKK..",
      ".....KKKKKK...." }, new Dictionary<char, Color> { { 'K', k }, { 'L', Px.C("#e6ddf5") }, { 'W', Wt }, { 'B', Px.C("#bfe3ff") }, { 'P', Px.C("#ffc2d9") } });
    Sticker(dir, "janela", new string[] {
      "KKKKKKKKKKKKKKKK",
      "KPPPPPPPPPPPPPPK",
      "KPDPDPLPLPWPWPPK",
      "KPDDDPLLLPWWWPPK",
      "KPPDPPPLPPPWPPPK",
      "KKKKKKKKKKKKKKKK",
      "KQQQQQQQQQQQQQQK",
      "KQQQKKKKKKKKQQQK",
      "KQQQKWWDWDWKQQQK",
      "KQQQKWWDDDWKQQQK",
      "KQQQKWWWDWWKQQQK",
      "KQQQKKKKKKKKQQQK",
      "KQQQQQQQQQQQQQQK",
      "KKKKKKKKKKKKKKKK" }, new Dictionary<char, Color> { { 'K', k }, { 'P', rosa }, { 'Q', rosaClaro }, { 'D', coracao }, { 'L', lilas }, { 'W', Wt } });
  }

  // =================== ÍCONE DO APP: o gatinho do meaow (29x32) ===================
  // K = preto, W = branco (olhos), . = fundo
  static readonly string[] CAT = {
    "......KKK....................",
    "......KKK....................",
    "......KKKK...................",
    "......KKKK....KKK............",
    "......KKKK...KKKKK.....KKK...",
    "......KKKK...KKKKK....KKKK...",
    "......KKKKK.KKKKKKKKKKKKKK...",
    "......KKKKK.KKKKKKKKKKKKKK...",
    "......KKKKK.KKKKKKKKKKKKKK...",
    "......KKKKK.KKKKKKKKKKKKKK...",
    "......KKKKKKKKKKKKKKKKKKKK...",
    ".....KKKKKKKKKKKKKWKKKKWKKK..",
    "....KKKKKKKKKKKKKKWKKKKWKKK..",
    "....KKKKKKKKKKKKKKWKKKKWKKK..",
    "...KKKKKKKKKKKKKKKKKKKKKKKK..",
    "...KKKKKKKKKKKKKKKKKKKKKKKK..",
    "..KKKKKKKKKKKKKKKKKKKKKKKKK..",
    "..KKKKKKKKKKKKKKKKKKKKKKKKK..",
    "..KKKKKKKKKKKKKKKKKKKKKKKK...",
    "..KKKKKKKKKKKKKKKKKKKKKKK....",
    ".KKKKKKKKKKKKKKKKKKKKKKKKK...",
    ".KKKKKKKKKKKKKKKKKKKKKKKKK...",
    ".KKKKKKKKKKKKKKKKKKKKKKKKKK..",
    "KKKKKK.KKKKKKKKKKKKKKKKKKKK..",
    "KKKKK....KKKKKKKKKKKKKKKKKKK.",
    "KKKKK.....KKKKKKKKK...KKKKKK.",
    "KKKK......KKKKKK.......KKKKKK",
    "KKKK......KKKKKK........KKKKK",
    ".KK.......KKKKK...........KK.",
    "..........KKKKK..............",
    "..........KKKKK..............",
    "...........KKK..............." };

  // o que tem na célula (gx, gy) do desenho: 0 = fundo, 1 = preto, 2 = branco (olhos)
  static int CatAt(double gx, double gy) {
    int i = (int)Math.Floor(gx), j = (int)Math.Floor(gy);
    if (i < 0 || j < 0 || j >= CAT.Length || i >= CAT[j].Length) return 0;
    char c = CAT[j][i];
    return c == 'K' ? 1 : c == 'W' ? 2 : 0;
  }

  // fundo branco: 0 = nenhum (transparente), 1 = quadrado, 2 = quadrado arredondado, 3 = círculo
  static bool InBg(int shape, double x, double y, int size) {
    if (shape == 0) return false;
    if (shape == 1) return true;
    double c = size / 2.0;
    if (shape == 3) { double dx = x - c, dy = y - c; return dx * dx + dy * dy <= c * c; }
    double r = size * 0.2, ex = Math.Min(x, size - x), ey = Math.Min(y, size - y);
    if (ex >= r || ey >= r) return true;
    double qx = r - ex, qy = r - ey;
    return qx * qx + qy * qy <= r * r;
  }

  // gato centralizado, `cell` px por pixel do desenho (inteiro = nítido; fracionário = borda suavizada)
  // eyes = false: olhos vazados (ícone temático do Android usa só a silhueta)
  static void Cat(string path, int size, double cell, int shape, bool eyes) {
    double ox = Math.Round((size - CAT[0].Length * cell) / 2), oy = Math.Round((size - CAT.Length * cell) / 2);
    const int S = 4;
    using (Bitmap b = new Bitmap(size, size, PixelFormat.Format32bppArgb)) {
      for (int y = 0; y < size; y++) for (int x = 0; x < size; x++) {
        double a = 0, v = 0;
        for (int sy = 0; sy < S; sy++) for (int sx = 0; sx < S; sx++) {
          double px = x + (sx + .5) / S, py = y + (sy + .5) / S;
          int k = CatAt((px - ox) / cell, (py - oy) / cell);
          if (k == 1) a += 1;
          else if ((k == 2 && eyes) || InBg(shape, px, py, size)) { a += 1; v += 255; }
        }
        if (a == 0) { b.SetPixel(x, y, Color.FromArgb(0, 0, 0, 0)); continue; }
        int g = (int)Math.Round(v / a);
        b.SetPixel(x, y, Color.FromArgb((int)Math.Round(a * 255 / (S * S)), g, g, g));
      }
      b.Save(path, ImageFormat.Png);
    }
  }

  public static void Icons(string pub, string root) {
    // PWA (navegador e tela inicial): gatinho no quadrado branco
    Cat(pub + "/icon-192.png", 192, 4, 1, true);
    Cat(pub + "/icon-512.png", 512, 11, 1, true);
    // tela de abertura do APK: o workflow passa assets/logo.png pro @capacitor/assets, que põe no fundo rosa
    Cat(root + "/assets/logo.png", 1024, 30, 0, true);
    // ícone do APK: o workflow copia android-res/ por cima do projeto android
    string res = root + "/android-res";
    string[] dens = { "mdpi", "hdpi", "xhdpi", "xxhdpi", "xxxhdpi" };
    double[] k = { 1, 1.5, 2, 3, 4 };
    for (int i = 0; i < dens.Length; i++) {
      string d = res + "/mipmap-" + dens[i];
      System.IO.Directory.CreateDirectory(d);
      int legacy = (int)Math.Round(48 * k[i]), adaptive = (int)Math.Round(108 * k[i]);
      Cat(d + "/meaow_icon.png", legacy, k[i], 2, true);              // Android 6 e 7
      Cat(d + "/meaow_icon_round.png", legacy, k[i], 3, true);        // Android 7.1 (redondo)
      Cat(d + "/meaow_icon_fg.png", adaptive, 1.5 * k[i], 0, true);   // Android 8+: frente do ícone (o fundo branco vem do xml)
      Cat(d + "/meaow_icon_mono.png", adaptive, 1.5 * k[i], 0, false); // Android 13+: ícone temático
    }
    string any = res + "/mipmap-anydpi-v26";
    System.IO.Directory.CreateDirectory(any);
    string xml = "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n"
      + "<adaptive-icon xmlns:android=\"http://schemas.android.com/apk/res/android\">\n"
      + "    <background android:drawable=\"@color/meaow_icon_bg\" />\n"
      + "    <foreground android:drawable=\"@mipmap/meaow_icon_fg\" />\n"
      + "    <monochrome android:drawable=\"@mipmap/meaow_icon_mono\" />\n"
      + "</adaptive-icon>\n";
    System.IO.File.WriteAllText(any + "/meaow_icon.xml", xml);
    System.IO.File.WriteAllText(any + "/meaow_icon_round.xml", xml);
    System.IO.Directory.CreateDirectory(res + "/values");
    System.IO.File.WriteAllText(res + "/values/meaow_icon.xml",
      "<?xml version=\"1.0\" encoding=\"utf-8\"?>\n<resources>\n    <color name=\"meaow_icon_bg\">#FFFFFF</color>\n</resources>\n");
  }
}
'@

Add-Type -TypeDefinition $src -ReferencedAssemblies System.Drawing

# limpa assets de versões antigas (criador de avatar e os emoticons msn, trocados pelos humores fofos)
$oldAvatar = Join-Path $pub 'avatar'
if (Test-Path $oldAvatar) { Remove-Item $oldAvatar -Recurse -Force }
foreach ($old in 'apaixonada', 'cool', 'piscada', 'sono', 'surpresa', 'feliz', 'triste', 'calma', 'raiva') { $f = Join-Path $pub "msn-$old.png"; if (Test-Path $f) { Remove-Item $f -Force } }

$stk = Join-Path $pub 'stickers'
New-Item -ItemType Directory -Force $stk | Out-Null

[Gen]::Humores($pub)
[Gen]::Patterns($pub)
[Gen]::Stickers($stk)
[Gen]::Icons($pub, $root)
Write-Output "assets gerados em $pub, assets/logo.png e android-res/"
