// 포스 화면 읽기 시험 (2027-01-02 사용자: 포스기 한 화면에서 포스·예약을 알트탭으로 번갈아 봄 → 뒤에 가려진 포스 창이 읽히는지 확인용)
// - 트레이에만 있음. 결과 창도 알트탭·작업 표시줄에 안 뜸(WS_EX_TOOLWINDOW).
// - 포스를 누르거나 바꾸지 않음. 창 모습만 가져와서 메모리에서 비교하고 버림. 파일 저장·인터넷 전송 코드 없음.
// - 창을 고를 필요 없음: 큰 창을 모두 지켜보다가 "보일 때 모습"과 "가려졌을 때 가져온 모습"을 비교. 브라우저(예약 화면)는 뺌.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("일품집 포스 화면 시험")]
[assembly: AssemblyProduct("일품집 포스 화면 시험")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace IlpumPosTest
{
    static class W
    {
        [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
        [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
        public delegate bool EnumProc(IntPtr h, IntPtr l);
        [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr h);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] public static extern bool IsHungAppWindow(IntPtr h);
        [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
        [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
        [DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint f);
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
        [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
        [DllImport("user32.dll")] public static extern IntPtr GetWindowDC(IntPtr h);
        [DllImport("user32.dll")] public static extern int ReleaseDC(IntPtr h, IntPtr dc);
        [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
        [DllImport("gdi32.dll")] public static extern bool BitBlt(IntPtr d, int x, int y, int w, int h, IntPtr s, int sx, int sy, uint op);
        [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
        public const uint SRCCOPY = 0x00CC0020;
        public static string Title(IntPtr h) { var s = new StringBuilder(200); GetWindowText(h, s, 200); return s.ToString(); }
        public static string Cls(IntPtr h) { var s = new StringBuilder(200); GetClassName(h, s, 200); return s.ToString(); }
        public static bool Cloaked(IntPtr h) { try { int v; return DwmGetWindowAttribute(h, 14, out v, 4) == 0 && v != 0; } catch { return false; } }
    }

    // 작게 줄인 그림(64×48). 비교·빈 화면 판정용
    class Thumb
    {
        public const int TW = 64, TH = 48;
        public byte[] P = new byte[TW * TH * 3];
        public static Thumb Of(Bitmap b)
        {
            var t = new Thumb();
            using (var s = new Bitmap(TW, TH, PixelFormat.Format24bppRgb))
            {
                using (var g = Graphics.FromImage(s)) { g.InterpolationMode = InterpolationMode.HighQualityBilinear; g.DrawImage(b, new Rectangle(0, 0, TW, TH)); }
                for (int y = 0, i = 0; y < TH; y++) for (int x = 0; x < TW; x++) { var c = s.GetPixel(x, y); t.P[i++] = c.R; t.P[i++] = c.G; t.P[i++] = c.B; }
            }
            return t;
        }
        // 전부 같은 색(까맣게·하얗게 나온 경우)
        public bool Blank()
        {
            double m = 0, v = 0; foreach (var p in P) m += p; m /= P.Length;
            foreach (var p in P) v += (p - m) * (p - m);
            return Math.Sqrt(v / P.Length) < 4;
        }
        // 비슷한 정도 0~100 (눈에 띄게 다른 칸의 비율로)
        public int Like(Thumb o)
        {
            int same = 0;
            for (int i = 0; i < P.Length; i += 3)
                if (Math.Abs(P[i] - o.P[i]) + Math.Abs(P[i + 1] - o.P[i + 1]) + Math.Abs(P[i + 2] - o.P[i + 2]) < 60) same++;
            return (int)Math.Round(100.0 * same / (TW * TH));
        }
    }

    class Way { public string Name; public int Vis, Ok, Blank, Fail, Like = -1, LikeMin = 101; public Bitmap Shot; public ulong Last; public int Changed; }

    class Target
    {
        public IntPtr H; public string Title, Cls, Proc; public Size Size;
        public Thumb Ref; public DateTime RefAt; public int Seen, Covered; public bool Min;
        public Way[] Ways = { new Way { Name = "방법 1" }, new Way { Name = "방법 2" }, new Way { Name = "방법 3" } };
        public Way Best()
        {
            Way b = null;
            foreach (var w in Ways) if (w.Ok > 0 && w.Ok >= w.Blank && (b == null || Score(w) > Score(b))) b = w;
            return b;
        }
        static int Score(Way w) { return (w.Like < 0 ? 50 : w.Like) * 10 + Math.Min(w.Ok, 9); }
        public bool Good { get { var b = Best(); return b != null && b.Ok >= 3 && (b.Like < 0 || b.Like >= 85); } }
    }

    class Watcher
    {
        static readonly string[] BROWSER = { "chrome", "msedge", "whale", "firefox", "iexplore", "opera", "brave", "msedgewebview2", "ilpum-waitbar" };
        static readonly string[] SHELL = { "Progman", "WorkerW", "Shell_TrayWnd", "Shell_SecondaryTrayWnd", "Windows.UI.Core.CoreWindow", "ApplicationFrameWindow", "Button", "XamlExplorerHostIslandWindow" };
        public readonly object Lock = new object();
        public List<Target> List = new List<Target>();
        readonly int me = Process.GetCurrentProcess().Id;
        volatile bool stop;
        public const int MAX = 6;

        public void Start() { var t = new Thread(Loop) { IsBackground = true }; t.Start(); }
        public void Stop() { stop = true; }
        public void Reset() { lock (Lock) List.Clear(); }

        void Loop()
        {
            while (!stop) { try { Step(); } catch { } Thread.Sleep(2000); }
        }

        void Step()
        {
            var now = new List<IntPtr>();
            W.EnumWindows((h, l) => { if (W.IsWindowVisible(h)) now.Add(h); return true; }, IntPtr.Zero);
            foreach (var h in now)
            {
                if (stop) return;
                Target t; lock (Lock) t = List.Find(x => x.H == h);
                bool min = W.IsIconic(h);
                if (t != null) t.Min = min;
                if (min) continue;
                W.RECT r; if (!W.GetWindowRect(h, out r)) continue;
                int w = r.R - r.L, hh = r.B - r.T;
                if (w < 500 || hh < 350 || w > 8000 || hh > 8000) continue;
                if (t == null)
                {
                    uint pid; W.GetWindowThreadProcessId(h, out pid); if (pid == me) continue;
                    string cls = W.Cls(h); if (Array.IndexOf(SHELL, cls) >= 0 || W.Cloaked(h)) continue;
                    string pn = "?"; try { pn = Process.GetProcessById((int)pid).ProcessName; } catch { }
                    if (Array.IndexOf(BROWSER, pn.ToLowerInvariant()) >= 0) continue;
                    t = new Target { H = h, Cls = cls, Proc = pn };
                    lock (Lock) { if (List.Count >= MAX) { int k = List.FindIndex(x => !W.IsWindow(x.H)); if (k < 0) continue; List.RemoveAt(k); } List.Add(t); }
                }
                t.Title = W.Title(h); t.Size = new Size(w, hh);
                if (W.IsHungAppWindow(h)) continue;      // 포스가 바쁠 때는 안 건드림
                int vis = Visible(h, r);
                if (vis >= 98) { using (var b = Screen0(r, w, hh)) if (b != null) { var th = Thumb.Of(b); lock (Lock) { t.Ref = th; t.RefAt = DateTime.Now; t.Seen++; } } if (t.Seen <= 3) for (int i = 0; i < 3; i++) Try(t, t.Ways[i], i, w, hh, true); }   // 보일 때도 세 번만 같은 방법으로 읽어 봄(가려져서 안 되는 건지 원래 안 되는 건지 구분) }
                else if (vis <= 3) { lock (Lock) t.Covered++; for (int i = 0; i < 3; i++) Try(t, t.Ways[i], i, w, hh, false); }
            }
        }

        // 창이 화면에 보이는 비율(%) — 격자 점마다 맨 위 창이 이 창인지
        static int Visible(IntPtr h, W.RECT r)
        {
            int n = 0, ok = 0; var vs = SystemInformation.VirtualScreen;
            for (int i = 0; i < 12; i++) for (int j = 0; j < 9; j++)
                {
                    var p = new W.POINT { X = r.L + (r.R - r.L) * (2 * i + 1) / 24, Y = r.T + (r.B - r.T) * (2 * j + 1) / 18 };
                    if (!vs.Contains(p.X, p.Y)) continue;
                    n++; if (W.GetAncestor(W.WindowFromPoint(p), 2) == h) ok++;
                }
            return n == 0 ? 50 : ok * 100 / n;
        }

        static Bitmap Screen0(W.RECT r, int w, int h)
        {
            var b = new Bitmap(w, h, PixelFormat.Format24bppRgb);
            try { using (var g = Graphics.FromImage(b)) g.CopyFromScreen(r.L, r.T, 0, 0, new Size(w, h)); return b; } catch { b.Dispose(); return null; }
        }

        void Try(Target t, Way way, int kind, int w, int h, bool seen)
        {
            Bitmap b = new Bitmap(w, h, PixelFormat.Format32bppRgb); bool ok = false;
            try
            {
                using (var g = Graphics.FromImage(b))
                {
                    IntPtr dc = g.GetHdc();
                    try
                    {
                        if (kind == 0) ok = W.PrintWindow(t.H, dc, 2);          // 윈도우 8.1+ : 화면 합성기가 가진 모습
                        else if (kind == 1) { IntPtr s = W.GetWindowDC(t.H); if (s != IntPtr.Zero) { ok = W.BitBlt(dc, 0, 0, w, h, s, 0, 0, W.SRCCOPY); W.ReleaseDC(t.H, s); } }
                        else ok = W.PrintWindow(t.H, dc, 0);                     // 예전 방식(프로그램이 직접 그려 줌)
                    }
                    finally { g.ReleaseHdc(dc); }
                }
                if (!ok && seen) return;
                if (!ok) { lock (Lock) way.Fail++; return; }
                var th = Thumb.Of(b);
                if (seen) { if (!th.Blank()) lock (Lock) way.Vis++; return; }
                lock (Lock)
                {
                    if (th.Blank()) { way.Blank++; return; }
                    way.Ok++;
                    if (t.Ref != null) { way.Like = th.Like(t.Ref); way.LikeMin = Math.Min(way.LikeMin, way.Like); }
                    ulong hash = Hash(b); if (way.Last != 0 && way.Last != hash) way.Changed++; way.Last = hash;
                    if (way.Shot != null) way.Shot.Dispose();
                    way.Shot = Small(b);
                }
            }
            catch { if (!seen) lock (Lock) way.Fail++; }
            finally { b.Dispose(); }
        }

        static Bitmap Small(Bitmap b)
        {
            double k = Math.Min(1, Math.Min(520.0 / b.Width, 340.0 / b.Height));
            var s = new Bitmap(Math.Max(1, (int)(b.Width * k)), Math.Max(1, (int)(b.Height * k)), PixelFormat.Format24bppRgb);
            using (var g = Graphics.FromImage(s)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.DrawImage(b, new Rectangle(0, 0, s.Width, s.Height)); }
            return s;
        }
        // 시계 숫자처럼 조금만 바뀌어도 알아채게 원본 전체를 더함
        static ulong Hash(Bitmap b)
        {
            var d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
            try
            {
                var row = new int[b.Width]; ulong x = 1469598103934665603;
                for (int y = 0; y < b.Height; y++) { Marshal.Copy(new IntPtr(d.Scan0.ToInt64() + (long)y * d.Stride), row, 0, row.Length); foreach (int p in row) x = (x ^ (uint)(p & 0xffffff)) * 1099511628211; }
                return x == 0 ? 1 : x;
            }
            finally { b.UnlockBits(d); }
        }
    }

    // 알트탭·작업 표시줄에 안 뜨는 창
    class QuietForm : Form
    {
        protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x80; p.ExStyle &= ~0x40000; return p; } }
        public QuietForm()
        {
            ShowInTaskbar = false; FormBorderStyle = FormBorderStyle.FixedToolWindow; MaximizeBox = MinimizeBox = false;
            TopMost = true; BackColor = Color.White; Font = new Font("맑은 고딕", 10f); StartPosition = FormStartPosition.CenterScreen; AutoScaleMode = AutoScaleMode.None;
        }
    }

    class Tray : ApplicationContext
    {
        readonly NotifyIcon ni; readonly Watcher w = new Watcher(); readonly System.Windows.Forms.Timer tm;
        QuietForm intro, res; bool told; DateTime began = DateTime.Now;
        Label head, sub, info; PictureBox pic;

        public Tray()
        {
            var m = new ContextMenuStrip();
            m.Items.Add("결과 보기", null, (s, e) => ShowResult());
            m.Items.Add("처음부터 다시", null, (s, e) => { w.Reset(); told = false; began = DateTime.Now; Fill(); });
            m.Items.Add(new ToolStripSeparator());
            m.Items.Add("끄기", null, (s, e) => Quit());
            Icon ic; try { ic = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { ic = SystemIcons.Application; }
            ni = new NotifyIcon { Icon = ic, Text = "일품집 포스 화면 시험", ContextMenuStrip = m, Visible = true };
            ni.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) ShowResult(); };
            ni.BalloonTipClicked += (s, e) => ShowResult();
            tm = new System.Windows.Forms.Timer { Interval = 1000 }; tm.Tick += (s, e) => Tick();
            Intro();
            w.Start(); tm.Start();
        }

        void Quit() { w.Stop(); tm.Stop(); ni.Visible = false; ExitThread(); }

        void Intro()
        {
            intro = new QuietForm { Text = "일품집 포스 화면 시험", ClientSize = new Size(470, 350) };
            intro.Controls.Add(new Label { Text = "이렇게 해 주세요", Font = new Font("맑은 고딕", 15f, FontStyle.Bold), Location = new Point(22, 18), AutoSize = true });
            intro.Controls.Add(new Label
            {
                Location = new Point(24, 62), Size = new Size(424, 216),
                Text = "1. 아래 [시작]을 눌러요. 이 창은 사라지고 오른쪽 아래 아이콘만 남아요.\n\n2. 포스를 테이블 화면으로 두고 5초 기다려요.\n\n3. 알트탭으로 예약 화면으로 넘어가서 1분쯤 기다려요.\n\n4. 알림이 뜨면 누르거나, 오른쪽 아래 아이콘을 눌러 결과를 보고 사진을 찍어 주세요. 아이콘이 안 보이면 이 프로그램을 한 번 더 실행하면 돼요.\n\n포스는 누르지 않고 보기만 해요. 저장하거나 보내는 것도 없어요."
            });
            var b = new Button { Text = "시작", Location = new Point(24, 292), Size = new Size(424, 42), BackColor = Color.FromArgb(0x5b, 0x45, 0xe8), ForeColor = Color.White, FlatStyle = FlatStyle.Flat, Font = new Font("맑은 고딕", 11f, FontStyle.Bold) };
            b.FlatAppearance.BorderSize = 0; b.Click += (s, e) => intro.Close();
            intro.Controls.Add(b); intro.AcceptButton = b; intro.Show();
        }

        // 가장 포스다운 창: 가려졌을 때 시험해 본 것 중 큰 창
        Target Pick()
        {
            Target b = null;
            foreach (var t in w.List) if (b == null || Rank(t) > Rank(b)) b = t;
            return b;
        }
        static long Rank(Target t)
        {
            string n = (t.Proc + " " + t.Title).ToLowerInvariant();
            return (n.Contains("pos") || n.Contains("포스") ? 4000000000L : 0) + (t.Covered > 0 ? 2000000000L : 0) + (long)t.Size.Width * t.Size.Height;
        }

        readonly EventWaitHandle again = new EventWaitHandle(false, EventResetMode.AutoReset, "IlpumPosTest-show");

        void Tick()
        {
            if (again.WaitOne(0)) ShowResult();
            if (!told)
            {
                bool done; lock (w.Lock) { var t = Pick(); done = t != null && t.Covered >= 25; }
                if (done) { told = true; ni.ShowBalloonTip(8000, "포스 화면 시험이 끝났어요", "여기를 눌러 결과를 보세요.", ToolTipIcon.Info); }
            }
            if (res != null && res.Visible) Fill();
        }

        void ShowResult()
        {
            if (intro != null && intro.Visible) intro.Close();
            if (res == null)
            {
                res = new QuietForm { Text = "포스 화면 시험 결과", ClientSize = new Size(560, 660) };
                head = new Label { Location = new Point(18, 12), Size = new Size(524, 34), Font = new Font("맑은 고딕", 15f, FontStyle.Bold) };
                sub = new Label { Location = new Point(20, 48), Size = new Size(520, 42) };
                pic = new PictureBox { Location = new Point(20, 94), Size = new Size(520, 340), SizeMode = PictureBoxSizeMode.CenterImage, BackColor = Color.FromArgb(0xee, 0xee, 0xf3) };
                info = new Label { Location = new Point(20, 442), Size = new Size(520, 210), Font = new Font("맑은 고딕", 9f), ForeColor = Color.FromArgb(0x44, 0x44, 0x55) };
                res.Controls.AddRange(new Control[] { head, sub, pic, info });
                res.FormClosing += (s, e) => { if (e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; res.Hide(); } };
            }
            Fill(); res.Show(); res.Activate();
        }

        void Fill()
        {
            if (res == null) return;
            lock (w.Lock)
            {
                var t = Pick(); var b = t == null ? null : t.Best(); Color c = Color.FromArgb(0x33, 0x33, 0x44); string h, s;
                if (t == null) { h = "아직 포스 창을 못 찾았어요"; s = "포스를 테이블 화면으로 띄워 주세요. 최소화(–)되어 있으면 못 봐요."; }
                else if (t.Covered == 0) { h = t.Min ? "포스가 최소화되어 있어요" : "포스 창을 찾았어요"; s = t.Min ? "최소화(–)하면 읽을 수 없어요. 알트탭으로만 넘어가 주세요." : "이제 알트탭으로 예약 화면으로 넘어가서 1분쯤 기다려 주세요."; }
                else if (t.Good) { h = "가려져 있어도 읽혀요"; c = Color.FromArgb(0x12, 0x7a, 0x4c); s = "아래 그림이 포스 테이블 화면이 맞으면 성공이에요. 이 창을 사진 찍어 보내 주세요."; }
                else if (t.Covered < 5) { h = "시험하는 중이에요"; s = "예약 화면을 보면서 조금만 더 기다려 주세요."; }
                else if (b != null) { h = "읽히는데 모습이 달라요"; c = Color.FromArgb(0xb3, 0x5c, 0x00); s = "아래 그림이 포스 화면이 맞는지 보고, 이 창을 사진 찍어 보내 주세요."; }
                else { h = "가려지면 안 읽혀요"; c = Color.FromArgb(0xb4, 0x23, 0x3c); s = "포스가 보일 때만 읽는 방법으로 하면 돼요. 이 창을 사진 찍어 보내 주세요."; }
                Set(head, h); head.ForeColor = c; Set(sub, s);
                var old = pic.Image; pic.Image = b != null && b.Shot != null ? new Bitmap(b.Shot) : null; if (old != null) old.Dispose();
                var x = new StringBuilder();
                if (t != null)
                {
                    x.Append("창: ").Append(t.Title.Length > 0 ? t.Title : "(제목 없음)").Append("  ·  ").Append(t.Proc).Append("  ·  ").Append(t.Cls).Append("  ·  ").Append(t.Size.Width).Append("×").Append(t.Size.Height).Append('\n');
                    x.Append("보일 때 ").Append(t.Seen).Append("번, 가려졌을 때 ").Append(t.Covered).Append("번 봤어요\n");
                    foreach (var y in t.Ways)
                        x.Append(y == b ? "▶ " : "   ").Append(y.Name).Append(": 보일 때 ").Append(y.Vis).Append(" · 가려졌을 때 ").Append(y.Ok).Append(" / 빈 화면 ").Append(y.Blank).Append(" / 실패 ").Append(y.Fail)
                         .Append(y.Like >= 0 ? " · 보일 때와 " + y.Like + "% 같음" : "").Append(y.Ok > 1 ? (y.Changed > 0 ? " · 뒤에서도 바뀜 " + y.Changed + "번" : " · 바뀐 적 없음") : "").Append('\n');
                    var o = new List<string>(); foreach (var z in w.List) if (z != t) o.Add(z.Proc); if (o.Count > 0) x.Append("다른 큰 창: ").Append(string.Join(", ", o.ToArray())).Append('\n');
                }
                x.Append('\n').Append(Env.Text());
                Set(info, x.ToString());
            }
        }
        static void Set(Label l, string s) { if (l.Text != s) l.Text = s; }
    }

    static class Env
    {
        static string os;
        static object Reg(string k) { try { return Registry.GetValue(@"HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Windows NT\CurrentVersion", k, null); } catch { return null; } }
        public static string Text()
        {
            if (os == null)
            {
                string b = "" + Reg("CurrentBuild"), n = "" + Reg("ProductName"); int bn; if (int.TryParse(b, out bn) && bn >= 22000) n = n.Replace("Windows 10", "Windows 11");   // 윈도우 11 도 이름은 10 으로 적혀 있음
                os = n + " " + (Reg("DisplayVersion") ?? Reg("ReleaseId")) + " (" + b + ") · " + (Environment.Is64BitOperatingSystem ? "64" : "32") + "비트";
            }
            var s = new StringBuilder(os); s.Append('\n');
            foreach (var d in Screen.AllScreens) s.Append("모니터 ").Append(d.Bounds.Width).Append("×").Append(d.Bounds.Height).Append(d.Primary ? "(주) " : " ");
            using (var g = Graphics.FromHwnd(IntPtr.Zero)) s.Append("· 배율 ").Append((int)Math.Round(g.DpiX / 96 * 100)).Append("%");
            return s.ToString();
        }
    }

    static class Program
    {
        [STAThread]
        static void Main()
        {
            bool first;
            using (var mx = new Mutex(true, "IlpumPosTest-one", out first))
            {
                if (!first) { using (var ev = new EventWaitHandle(false, EventResetMode.AutoReset, "IlpumPosTest-show")) ev.Set(); return; }   // 한 번 더 켜면 켜져 있는 쪽이 결과 창을 엶
                try { W.SetProcessDPIAware(); } catch { }
                Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
                Application.Run(new Tray());
            }
        }
    }
}
