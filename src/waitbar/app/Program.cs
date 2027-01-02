// 일품집 웨이팅 줄 — 윈도우 프로그램 (2026-12-21 사용자: "그냥 프로그램으로", "자동로그인")
// 제목 줄·주소 줄 없는 얇은 창 하나, 항상 위, 로그인은 한 번만(자동 로그인 토큰만 이 PC 에 저장, 비밀번호는 저장 안 함).
// 화면 내용은 운영 사이트의 waitbar 를 그대로 띄움 → 사이트를 고치면 프로그램도 같이 바뀜.
using System;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("일품집 웨이팅 줄")]
[assembly: AssemblyProduct("일품집 웨이팅 줄")]
[assembly: AssemblyVersion("1.3.0.0")]

namespace IlpumWaitbar
{
    static class Program
    {
        public static string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "IlpumWaitbar");
        [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

        [STAThread]
        static void Main()
        {
            AppDomain.CurrentDomain.AssemblyResolve += (s, e) =>
            {
                byte[] b = Res(new AssemblyName(e.Name).Name + ".dll");
                return b == null ? null : Assembly.Load(b);
            };
            bool first;
            using (var mx = new Mutex(true, "IlpumWaitbar-one", out first))
            {
                if (!first) { using (var ev = new EventWaitHandle(false, EventResetMode.AutoReset, "IlpumWaitbar-show")) ev.Set(); return; }   // 이미 켜져 있으면 또 안 켜고, 숨겨 둔 줄을 다시 보이게
                try { SetProcessDPIAware(); } catch { }
                Application.EnableVisualStyles();
                Application.SetCompatibleTextRenderingDefault(false);
                Run();
            }
        }

        [MethodImpl(MethodImplOptions.NoInlining)]
        static void Run() { Application.Run(new Bar()); }

        public static byte[] Res(string name)
        {
            using (var st = typeof(Program).Assembly.GetManifestResourceStream(name))
            {
                if (st == null) return null;
                using (var ms = new MemoryStream()) { st.CopyTo(ms); return ms.ToArray(); }
            }
        }
    }

    class Bar : Form
    {
        const string SITE = "https://ilpum.yoyo925.workers.dev/";
        const string BAR_URL = SITE + "waitbar?app=1";
        // 로그인됐는지: 자동 로그인 토큰이 있으면 1. 자동 로그인을 안 고르고 로그인했으면 그 토큰을 자동 로그인용으로 옮겨 둠(비밀번호는 저장 안 함)
        const string JS_CHECK = "(function(){try{var k='ilpum-fr-conf',c=JSON.parse(localStorage.getItem(k)||'{}')||{};if(c.ses&&c.ses.refresh_token)return 1;var t=sessionStorage.getItem('fr-ses');if(t){var j=JSON.parse(t);if(j&&j.refresh_token){c.ses=j;localStorage.setItem(k,JSON.stringify(c));return 1;}}}catch(e){}return 0})()";
        const string JS_LOGOUT = "(function(){try{var k='ilpum-fr-conf',c=JSON.parse(localStorage.getItem(k)||'{}')||{};delete c.ses;localStorage.setItem(k,JSON.stringify(c));sessionStorage.removeItem('fr-ses');}catch(e){}return 1})()";

        [DllImport("user32.dll")] static extern bool ReleaseCapture();
        [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h, int msg, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
        static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        const int EDGE = 5;   // 오른쪽·아래 가장자리(끌어서 크기 조절)

        WebView2 web;
        Panel grip;
        System.Windows.Forms.Timer tick, retry;
        int retryMs;
        ToolStripMenuItem miTop, miShow;
        NotifyIcon tray;
        bool loginMode, ready, topOn = true;
        double zoom = 1.0;   // 글씨 크기(메뉴에서 크게·작게, 이 PC 에 기억)
        Rectangle barBounds;
        string cfg = Path.Combine(Program.Dir, "window.txt");

        float K { get { return DeviceDpi / 96f; } }
        int S(int v) { return (int)Math.Round(v * K); }

        protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x80; p.ExStyle &= ~0x40000; return p; } }   // 도구 창 = 알트탭 목록에서 빠짐

        public Bar()
        {
            Text = "일품집 웨이팅";
            FormBorderStyle = FormBorderStyle.None;
            StartPosition = FormStartPosition.Manual;
            ShowInTaskbar = false;   // 알트탭·작업 표시줄에 안 뜸(2027-01-02 사용자) → 오른쪽 아래 아이콘으로 여닫기
            BackColor = Color.FromArgb(0xe3, 0xcf, 0x6a);
            Padding = new Padding(0, 0, EDGE, EDGE);
            MinimumSize = new Size(S(260), S(40));
            try { Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }

            Rectangle wa = Screen.PrimaryScreen.WorkingArea;
            barBounds = new Rectangle(wa.Left, wa.Top, wa.Width, S(58));
            LoadCfg();
            Bounds = barBounds;
            TopMost = topOn;

            var menu = new ContextMenuStrip();
            miShow = new ToolStripMenuItem("숨기기");
            miShow.Click += (s, e) => ShowHide(!Visible);
            menu.Items.Add(miShow);
            menu.Opening += (s, e) => miShow.Text = Visible ? "숨기기" : "보이기";
            miTop = new ToolStripMenuItem("항상 위에 띄우기") { Checked = topOn };
            miTop.Click += (s, e) => ToggleTop();
            menu.Items.Add(miTop);
            menu.Items.Add("글씨 작게", null, (s, e) => Zoom(-0.1));
            menu.Items.Add("글씨 크게", null, (s, e) => Zoom(0.1));
            menu.Items.Add("새로고침", null, (s, e) => { if (ready) web.CoreWebView2.Navigate(loginMode ? SITE : BAR_URL); });
            menu.Items.Add("맨 위 가로 줄로(처음 위치)", null, (s, e) =>
            {
                Rectangle w = Screen.FromControl(this).WorkingArea;
                barBounds = new Rectangle(w.Left, w.Top, w.Width, S(58));
                if (!loginMode) Bounds = barBounds;
                SaveCfg();
            });
            menu.Items.Add("로그아웃(다른 아이디로)", null, async (s, e) =>
            {
                if (!ready) return;
                if (MessageBox.Show(this, "로그아웃할까요?", "일품집 웨이팅", MessageBoxButtons.YesNo) != DialogResult.Yes) return;
                try { await web.CoreWebView2.ExecuteScriptAsync(JS_LOGOUT); } catch { }
                EnterLogin();
            });
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("끝내기", null, (s, e) => Close());

            grip = new Panel { Dock = DockStyle.Left, Width = S(18), BackColor = Color.FromArgb(0xf2, 0xd6, 0x4b), Cursor = Cursors.SizeAll, ContextMenuStrip = menu };
            grip.Paint += (s, e) =>
            {
                using (var br = new SolidBrush(Color.FromArgb(0x7a, 0x66, 0x10)))
                {
                    int d = S(3), x = (grip.Width - d) / 2, y0 = grip.Height / 2 - S(8);
                    for (int i = 0; i < 3; i++) e.Graphics.FillEllipse(br, x, y0 + i * S(7), d, d);
                }
            };
            grip.Resize += (s, e) => grip.Invalidate();
            grip.DoubleClick += (s, e) => ToggleTop();   // 손잡이 두 번 누르기 = 항상 위 켜고 끄기
            grip.MouseDown += (s, e) =>
            {
                if (e.Button != MouseButtons.Left || e.Clicks > 1) return;
                ReleaseCapture(); SendMessage(Handle, 0xA1, new IntPtr(2), IntPtr.Zero);   // 제목 줄처럼 끌어서 옮기기
            };
            new ToolTip().SetToolTip(grip, "끌어서 옮기기 · 두 번 누르기: 항상 위 켜고 끄기 · 오른쪽 클릭: 메뉴");

            tray = new NotifyIcon { Icon = Icon ?? SystemIcons.Application, Text = "일품집 웨이팅 줄 (누르면 보이기/숨기기)", ContextMenuStrip = menu, Visible = true };
            tray.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) ShowHide(!Visible || (!topOn && !loginMode)); };   // 항상 위를 껐으면 뒤에 가려져 있을 수 있어 앞으로 꺼냄
            FormClosed += (s, e) => { tray.Visible = false; tray.Dispose(); };

            web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(0xff, 0xf8, 0xc9) };
            Controls.Add(web);
            Controls.Add(grip);

            tick = new System.Windows.Forms.Timer { Interval = 1500 };
            tick.Tick += async (s, e) =>
            {
                if (again.WaitOne(0)) ShowHide(true);
                if (topOn && !loginMode && Visible && WindowState == FormWindowState.Normal)
                    SetWindowPos(Handle, HWND_TOPMOST, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);   // 포스 프로그램 뒤로 안 가게(크기·위치·포커스는 그대로)
                if (loginMode && ready && await Logged()) LeaveLogin();
            };
            Shown += async (s, e) => await Init();
            ResizeEnd += (s, e) => { if (!loginMode) { barBounds = Bounds; SaveCfg(); } };
            FormClosing += (s, e) => { if (!loginMode && WindowState == FormWindowState.Normal) barBounds = Bounds; SaveCfg(); };
        }

        async System.Threading.Tasks.Task Init()
        {
            try
            {
                Directory.CreateDirectory(Program.Dir);
                string arch = Environment.Is64BitProcess ? "x64" : "x86";
                string ldir = Path.Combine(Program.Dir, "loader-" + arch);
                Directory.CreateDirectory(ldir);
                string lp = Path.Combine(ldir, "WebView2Loader.dll");
                byte[] lb = Program.Res(arch + ".WebView2Loader.dll");
                try { if (!File.Exists(lp) || new FileInfo(lp).Length != lb.Length) File.WriteAllBytes(lp, lb); } catch { }
                CoreWebView2Environment.SetLoaderDllFolderPath(ldir);
                var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Dir, "data"));
                await web.EnsureCoreWebView2Async(env);
            }
            catch (Exception ex)
            {
                TopMost = false;
                MessageBox.Show(this, "화면을 띄우는 부품(Microsoft Edge WebView2)이 이 컴퓨터에 없거나 켜지지 않았어요.\n\n인터넷에서 \"WebView2 런타임\"을 검색해 설치한 뒤 다시 켜 주세요.\n\n(" + ex.Message + ")", "일품집 웨이팅");
                Close(); return;
            }
            var st = web.CoreWebView2.Settings;
            st.AreDefaultContextMenusEnabled = false;
            st.IsStatusBarEnabled = false;
            st.AreDevToolsEnabled = false;
            st.IsZoomControlEnabled = false;
            web.ZoomFactor = zoom;
            st.IsPasswordAutosaveEnabled = false;   // 비밀번호는 저장 안 함(자동 로그인 토큰만)
            web.CoreWebView2.NewWindowRequested += (s, e) =>
            {
                e.Handled = true;   // 새 창은 안 띄움. '통합관리에서 로그인' 링크면 로그인 화면으로
                if (!loginMode) BeginInvoke(new Action(async () => { try { await web.CoreWebView2.ExecuteScriptAsync(JS_LOGOUT); } catch { } EnterLogin(); }));
            };
            web.CoreWebView2.WebMessageReceived += (s, e) =>
            {   // 웨이팅 줄의 📌 버튼 = 항상 위 켜고 끄기
                string m = null; try { m = e.TryGetWebMessageAsString(); } catch { }
                if (m == "top") ToggleTop();
                else if (m == "drag" && !loginMode && (MouseButtons & MouseButtons.Left) != 0) { ReleaseCapture(); SendMessage(Handle, 0xA1, new IntPtr(2), IntPtr.Zero); }   // 웨이팅 줄 빈 곳을 잡고 끌면 창 옮기기
            };
            web.CoreWebView2.NavigationCompleted += async (s, e) =>
            {
                if (!e.IsSuccess)
                {   // 인터넷이 끊겼으면 점점 느리게 다시 시도(10초 → 20초 → … 최대 5분)
                    retryMs = Math.Min(retryMs == 0 ? 10000 : retryMs * 2, 300000);
                    retry.Interval = retryMs; retry.Stop(); retry.Start();
                    return;
                }
                retryMs = 0; retry.Stop();
                if (loginMode) return;
                if (!await Logged()) EnterLogin();
                else TellTop();
            };
            retry = new System.Windows.Forms.Timer();
            retry.Tick += (s, e) => { retry.Stop(); web.CoreWebView2.Navigate(loginMode ? SITE : BAR_URL); };
            ready = true;
            web.CoreWebView2.Navigate(BAR_URL);
            tick.Start();
        }

        readonly EventWaitHandle again = new EventWaitHandle(false, EventResetMode.AutoReset, "IlpumWaitbar-show");

        void ShowHide(bool on)
        {
            if (!on) { Hide(); return; }
            Show(); BringToFront(); if (loginMode) Activate();
        }

        void ToggleTop()
        {
            topOn = !topOn; miTop.Checked = topOn; TopMost = topOn;
            if (!topOn) SetWindowPos(Handle, new IntPtr(-2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);   // 끄면 바로 보통 창으로
            SaveCfg(); TellTop();
        }

        void TellTop()
        {
            try { if (ready && !loginMode) web.CoreWebView2.PostWebMessageAsString(topOn ? "top:1" : "top:0"); } catch { }
            grip.BackColor = topOn ? Color.FromArgb(0xf2, 0xd6, 0x4b) : Color.FromArgb(0xd8, 0xd2, 0xb8);   // 꺼지면 손잡이 회색
        }

        void Zoom(double d)
        {
            zoom = Math.Max(0.5, Math.Min(2.0, Math.Round((zoom + d) * 10) / 10));
            if (ready) web.ZoomFactor = zoom;
            SaveCfg();
        }

        async System.Threading.Tasks.Task<bool> Logged()
        {
            try { return (await web.CoreWebView2.ExecuteScriptAsync(JS_CHECK)).Trim() == "1"; } catch { return false; }
        }

        void EnterLogin()
        {
            if (loginMode) return;
            if (WindowState == FormWindowState.Normal) barBounds = Bounds;
            loginMode = true;
            Rectangle wa = Screen.FromControl(this).WorkingArea;
            int w = Math.Min(S(520), wa.Width), h = Math.Min(S(720), wa.Height);
            Bounds = new Rectangle(wa.Left + (wa.Width - w) / 2, wa.Top + (wa.Height - h) / 2, w, h);
            web.CoreWebView2.Navigate(SITE);
            Activate();
        }

        void LeaveLogin()
        {
            loginMode = false;
            Bounds = barBounds;
            web.CoreWebView2.Navigate(BAR_URL);
        }

        void LoadCfg()
        {
            try
            {
                string[] p = File.ReadAllText(cfg).Trim().Split(',');
                var r = new Rectangle(int.Parse(p[0]), int.Parse(p[1]), int.Parse(p[2]), int.Parse(p[3]));
                if (p.Length > 4) topOn = p[4] != "0";
                double zz; if (p.Length > 5 && double.TryParse(p[5], System.Globalization.NumberStyles.Float, System.Globalization.CultureInfo.InvariantCulture, out zz) && zz >= 0.5 && zz <= 2) zoom = zz;
                bool seen = false;
                foreach (Screen sc in Screen.AllScreens) if (sc.WorkingArea.IntersectsWith(r)) seen = true;
                if (seen && r.Width >= 200 && r.Height >= 30) barBounds = r;   // 모니터가 바뀌어 화면 밖이면 처음 위치로
            }
            catch { }
        }

        void SaveCfg()
        {
            try
            {
                Directory.CreateDirectory(Program.Dir);
                File.WriteAllText(cfg, barBounds.X + "," + barBounds.Y + "," + barBounds.Width + "," + barBounds.Height + "," + (topOn ? "1" : "0") + "," + zoom.ToString(System.Globalization.CultureInfo.InvariantCulture));
            }
            catch { }
        }

        protected override void WndProc(ref Message m)
        {
            base.WndProc(ref m);
            if (m.Msg == 0x84 && (int)m.Result == 1)   // 가장자리에서 크기 조절
            {
                long lp = m.LParam.ToInt64();
                Point pt = PointToClient(new Point((short)(lp & 0xFFFF), (short)((lp >> 16) & 0xFFFF)));
                bool r = pt.X >= ClientSize.Width - EDGE, b = pt.Y >= ClientSize.Height - EDGE;
                if (r && b) m.Result = new IntPtr(17);
                else if (r) m.Result = new IntPtr(11);
                else if (b) m.Result = new IntPtr(15);
            }
        }
    }
}
