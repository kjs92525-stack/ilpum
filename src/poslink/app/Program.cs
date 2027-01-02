// 일품집 포스 연결 (2027-01-02 사용자: 포스 화면을 읽어 NEW 예약 관리에 "사용 중" 표시)
// - 트레이에만 있음. 창도 알트탭·작업 표시줄에 안 뜸(WS_EX_TOOLWINDOW).
// - 포스를 누르거나 바꾸지 않음. 포스 창 모습을 메모리에서만 보고 버림. 그림 저장·전송 없음.
// - 보내는 것: 몇 층인지 + 사용 중인 자리 번호. 금액·메뉴·이름은 안 읽음(칸 색만 봄).
// - 자리 좌표와 서버 주소는 사이트의 pos-layout.json 에서 받음 → 배치가 바뀌어도 프로그램은 그대로.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Net;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("일품집 포스 연결")]
[assembly: AssemblyProduct("일품집 포스 연결")]
[assembly: AssemblyVersion("1.0.0.0")]

namespace IlpumPos
{
    static class W
    {
        [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
        public delegate bool EnumProc(IntPtr h, IntPtr l);
        [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc f, IntPtr l);
        [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
        [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
        [DllImport("user32.dll")] public static extern bool IsHungAppWindow(IntPtr h);
        [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
        [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
        [DllImport("user32.dll")] public static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
        [DllImport("user32.dll")] public static extern IntPtr GetWindowDC(IntPtr h);
        [DllImport("user32.dll")] public static extern int ReleaseDC(IntPtr h, IntPtr dc);
        [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
        [DllImport("gdi32.dll")] public static extern bool BitBlt(IntPtr d, int x, int y, int w, int h, IntPtr s, int sx, int sy, uint op);
    }

    class Cell { public string Id; public Rectangle R; }
    class Floor { public string F, Name; public Rectangle Tab; public List<Cell> Cells = new List<Cell>(); }
    class Layout
    {
        public string Url, Key, Proc; public int Wd, Ht; public List<Floor> Floors = new List<Floor>();
        static Rectangle Box(object o, int i) { var a = (IList)o; int x = Convert.ToInt32(a[i]), y = Convert.ToInt32(a[i + 1]); return new Rectangle(x, y, Convert.ToInt32(a[i + 2]) - x, Convert.ToInt32(a[i + 3]) - y); }
        public static Layout Parse(string s, bool test)
        {
            var d = new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(s);
            var l = new Layout { Url = (string)d["url"], Key = (string)d["key"], Proc = (string)d["proc"], Wd = Convert.ToInt32(d["w"]), Ht = Convert.ToInt32(d["h"]) };
            var u = new Uri(l.Url); if (!test && (u.Scheme != "https" || !u.Host.EndsWith(".supabase.co"))) throw new Exception("주소");
            foreach (Dictionary<string, object> f in (IList)d["floors"])
            {
                var x = new Floor { F = (string)f["f"], Name = (string)f["name"], Tab = Box(f["tab"], 0) };
                foreach (IList c in (IList)f["cells"]) x.Cells.Add(new Cell { Id = (string)c[0], R = Box(c, 1) });
                l.Floors.Add(x);
            }
            if (l.Floors.Count == 0) throw new Exception("층");
            return l;
        }
    }

    // 그림 한 장에서 읽은 것
    class Seen { public Floor Floor; public List<string> Used = new List<string>(); public string Sig { get { return Floor.F + ":" + string.Join(",", Used.ToArray()); } } }

    static class Eye
    {
        class Px { public int[] P; public int Wd, Ht; public double Kx, Ky; }
        static Px Load(Bitmap b, Layout l)
        {
            var d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppRgb);
            try { var p = new int[b.Width * b.Height]; for (int y = 0; y < b.Height; y++) Marshal.Copy(new IntPtr(d.Scan0.ToInt64() + (long)y * d.Stride), p, y * b.Width, b.Width); return new Px { P = p, Wd = b.Width, Ht = b.Height, Kx = (double)b.Width / l.Wd, Ky = (double)b.Height / l.Ht }; }
            finally { b.UnlockBits(d); }
        }
        // 네모 안에서 파랑·하양·주황 점의 비율
        static void Frac(Px p, double x, double y, double w, double h, out double blue, out double white, out double orange)
        {
            int n = 0, b = 0, wh = 0, o = 0;
            for (int i = 0; i < 20; i++) for (int j = 0; j < 12; j++)
                {
                    int X = (int)((x + w * (i + .5) / 20) * p.Kx), Y = (int)((y + h * (j + .5) / 12) * p.Ky); if (X < 0 || Y < 0 || X >= p.Wd || Y >= p.Ht) continue;
                    int c = p.P[Y * p.Wd + X], r = c >> 16 & 255, g = c >> 8 & 255, q = c & 255, mx = Math.Max(r, Math.Max(g, q)), mn = Math.Min(r, Math.Min(g, q));
                    n++; if (q - r > 50 && q >= g) b++; else if (mn > 150 && mx - mn < 60) wh++; if (r - q > 60 && r > g) o++;
                }
            if (n == 0) n = 1; blue = (double)b / n; white = (double)wh / n; orange = (double)o / n;
        }
        // 테이블 화면이 아니면 null. known=false 면 층은 알지만 자리 배치를 모름
        public static Seen Read(Bitmap bmp, Layout l, out Floor tab)
        {
            tab = null; var p = Load(bmp, l); double b, w, o; Floor on = null; int ons = 0;
            foreach (var f in l.Floors) { Frac(p, f.Tab.X, f.Tab.Y, f.Tab.Width, f.Tab.Height, out b, out w, out o); if (o > .4) { on = f; ons++; } }
            if (ons != 1) return null; tab = on; if (on.Cells.Count == 0) return null;
            var s = new Seen { Floor = on }; int clear = 0;
            foreach (var c in on.Cells)
            {
                // 칸 위쪽은 번호 띠라서 아래쪽만 봄
                Frac(p, c.R.X + 8, c.R.Y + c.R.Height * .45, c.R.Width - 16, c.R.Height * .55 - 8, out b, out w, out o);
                if (b > .6 || w > .5) clear++; if (w <= .5) s.Used.Add(c.Id);
            }
            return clear >= on.Cells.Count * .9 ? s : null;
        }
    }

    class Link
    {
        public readonly object Lock = new object();
        public string Site = "https://ilpum.yoyo925.workers.dev", Key = ""; public bool Test;
        public Layout L; public string Head = "포스 창을 찾는 중이에요", Sub = ""; public int Tone; public Bitmap Shot; public bool WantShot; public Action Denied;
        public readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "ilpum-pos");
        volatile bool stop; readonly Dictionary<string, string> sent = new Dictionary<string, string>(); readonly Dictionary<string, DateTime> sentAt = new Dictionary<string, DateTime>();
        string last = ""; DateTime netNext = DateTime.MinValue, layNext = DateTime.MinValue; int fails; string netErr = "";

        public void Start() { LoadKey(); new Thread(Loop) { IsBackground = true }.Start(); }
        public void Stop() { stop = true; }
        string KeyFile { get { return Path.Combine(Dir, "link.dat"); } }
        void LoadKey() { try { Key = Encoding.UTF8.GetString(ProtectedData.Unprotect(File.ReadAllBytes(KeyFile), null, DataProtectionScope.CurrentUser)); } catch { Key = ""; } }
        void SaveKey() { try { Directory.CreateDirectory(Dir); if (Key == "") File.Delete(KeyFile); else File.WriteAllBytes(KeyFile, ProtectedData.Protect(Encoding.UTF8.GetBytes(Key), null, DataProtectionScope.CurrentUser)); } catch { } }

        void Loop() { while (!stop) { try { Step(); } catch (Exception e) { Say("잠시 문제가 있어요. 다시 해 볼게요", e.Message, 1); } for (int i = 0; i < 30 && !stop; i++) Thread.Sleep(100); } }
        void Say(string h, string s, int tone) { lock (Lock) { Head = h; Sub = s; Tone = tone; } }

        string Http(string url, string body, bool auth)
        {
            var q = (HttpWebRequest)WebRequest.Create(url); q.Timeout = q.ReadWriteTimeout = 12000; q.UserAgent = "ilpum-pos";
            if (auth) { q.Headers["apikey"] = L.Key; q.Headers["Authorization"] = "Bearer " + L.Key; }
            if (body != null) { q.Method = "POST"; q.ContentType = "application/json"; var b = Encoding.UTF8.GetBytes(body); q.ContentLength = b.Length; using (var s = q.GetRequestStream()) s.Write(b, 0, b.Length); }
            using (var r = q.GetResponse()) using (var t = new StreamReader(r.GetResponseStream(), Encoding.UTF8)) return t.ReadToEnd();
        }

        void GetLayout()
        {
            if (DateTime.UtcNow < layNext) return; string f = Path.Combine(Dir, "layout.json");
            try { string s = Http(Site + "/pos-layout.json?t=" + DateTime.UtcNow.Ticks, null, false); var l = Layout.Parse(s, Test); L = l; layNext = DateTime.UtcNow.AddMinutes(30); try { Directory.CreateDirectory(Dir); File.WriteAllText(f, s); } catch { } }
            catch { layNext = DateTime.UtcNow.AddMinutes(L == null ? 1 : 10); if (L == null) try { L = Layout.Parse(File.ReadAllText(f), Test); } catch { } }
        }

        // ok / no / bad
        string Send(string k, string f, List<string> t)
        {
            var d = new Dictionary<string, object>(); d["k"] = k; d["f"] = f; d["t"] = t;
            return Http(L.Url + "/rest/v1/rpc/pos_in", new JavaScriptSerializer().Serialize(d), true).Trim().Trim('"');
        }

        // 코드 확인 → 맞으면 저장. 결과 글
        public string Connect(string k)
        {
            k = (k ?? "").Trim(); if (k.Length < 32 || k.Length > 100 || !k.StartsWith("IP")) return "복사한 것이 연결 코드가 아니에요. NEW 예약 관리 → 더보기 → 포스 연결에서 코드를 다시 복사해 주세요.";
            layNext = DateTime.MinValue; GetLayout(); if (L == null) return "인터넷 연결을 확인해 주세요.";
            try { if (Send(k, null, new List<string>()) != "ok") return "맞지 않는 코드예요. 새로 복사해서 다시 눌러 주세요."; } catch { return "인터넷 연결을 확인해 주세요."; }
            Key = k; SaveKey(); lock (sent) { sent.Clear(); sentAt.Clear(); } fails = 0; netNext = DateTime.MinValue; return null;
        }
        public void Forget() { Key = ""; SaveKey(); }

        Bitmap Grab(IntPtr h, int w, int ht, bool print)
        {
            var b = new Bitmap(w, ht, PixelFormat.Format32bppRgb); bool ok = false;
            using (var g = Graphics.FromImage(b))
            {
                IntPtr dc = g.GetHdc();
                try { if (print) ok = W.PrintWindow(h, dc, 2); else { IntPtr s = W.GetWindowDC(h); if (s != IntPtr.Zero) { ok = W.BitBlt(dc, 0, 0, w, ht, s, 0, 0, 0x00CC0020); W.ReleaseDC(h, s); } } }
                finally { g.ReleaseHdc(dc); }
            }
            if (!ok) { b.Dispose(); return null; }
            return b;
        }

        void Step()
        {
            GetLayout(); if (L == null) { Say("인터넷 연결을 확인해 주세요", "자리 배치를 못 받았어요. 1분 뒤 다시 해 볼게요.", 2); return; }
            var ids = new List<uint>(); foreach (var p in Process.GetProcessesByName(L.Proc)) { ids.Add((uint)p.Id); p.Dispose(); }
            if (ids.Count == 0) { Say("포스가 꺼져 있어요", "포스를 켜면 저절로 이어져요.", 1); last = ""; return; }
            var list = new List<IntPtr>(); bool min = false;
            W.EnumWindows((h, l) => { uint pid; W.GetWindowThreadProcessId(h, out pid); if (ids.Contains(pid) && W.IsWindowVisible(h)) { if (W.IsIconic(h)) min = true; else list.Add(h); } return true; }, IntPtr.Zero);
            Seen seen = null; Floor tab = null;
            foreach (var h in list)
            {
                W.RECT r; if (!W.GetWindowRect(h, out r) || W.IsHungAppWindow(h)) continue; int w = r.R - r.L, ht = r.B - r.T;
                if (w < L.Wd * .75 || ht < L.Ht * .75 || w > L.Wd * 2.2 || Math.Abs((double)w / ht - (double)L.Wd / L.Ht) > .06) continue;
                for (int k = 0; k < 2 && seen == null; k++)
                    using (var b = Grab(h, w, ht, k == 0))
                    {
                        if (b == null) continue; Floor t; seen = Eye.Read(b, L, out t); if (t != null) tab = t;
                        if (WantShot && (t != null || Shot == null)) { var s = Mark(b, seen); lock (Lock) { if (Shot != null) Shot.Dispose(); Shot = s; } }
                    }
                if (seen != null) break;
            }
            if (Key == "") { Say("아직 연결되지 않았어요", seen != null ? "포스는 잘 읽혀요. 아래 단추로 연결해 주세요." : "NEW 예약 관리 → 더보기 → 포스 연결에서 코드를 복사한 뒤 아래 단추를 눌러 주세요.", 1); return; }
            if (seen == null)
            {
                last = "";
                if (tab != null && tab.Cells.Count == 0) Say(tab.Name + " 자리 배치가 아직 없어요", "이 창을 사진 찍어 보내 주시면 " + tab.Name + "도 읽을 수 있어요.", 1);
                else if (min && list.Count == 0) Say("포스가 최소화되어 있어요", "최소화(–)하면 못 읽어요. 알트탭으로만 넘어가 주세요.", 1);
                else Say("포스 테이블 화면을 기다려요", "주문 화면이 열려 있을 때는 그대로 두고, 테이블 화면이 나오면 다시 읽어요.", 0);
                return;
            }
            string sig = seen.Sig; bool same = sig == last; last = sig;
            string was; lock (sent) sent.TryGetValue(seen.Floor.F, out was);
            bool due = was != sig || DateTime.UtcNow - sentAt[seen.Floor.F] > TimeSpan.FromMinutes(5);
            if (due && same && DateTime.UtcNow >= netNext)            // 두 번 연달아 같게 보일 때만 보냄
            {
                try
                {
                    string a = Send(Key, seen.Floor.F, seen.Used);
                    if (a == "no") { Forget(); Say("연결이 끊겼어요", "새 연결 코드를 복사해서 다시 연결해 주세요.", 2); if (Denied != null) Denied(); return; }
                    lock (sent) { sent[seen.Floor.F] = sig; sentAt[seen.Floor.F] = DateTime.UtcNow; } fails = 0; netErr = "";
                }
                catch { fails++; netNext = DateTime.UtcNow.AddSeconds(Math.Min(300, 10 * Math.Pow(2, Math.Min(fails - 1, 5)))); netErr = "지금은 인터넷이 안 돼요. 저절로 다시 보내요."; }
            }
            Say(netErr == "" ? "연결되어 있어요" : "인터넷을 기다려요", netErr != "" ? netErr : seen.Floor.Name + " 사용 중 " + seen.Used.Count + "자리" + (seen.Used.Count > 0 ? ": " + string.Join(", ", seen.Used.ToArray()) : ""), netErr == "" ? 3 : 2);
        }

        // 상태 창에 보여 줄 그림: 사용 중으로 읽은 자리에 초록 테두리
        Bitmap Mark(Bitmap b, Seen s)
        {
            var o = new Bitmap(520, 390, PixelFormat.Format24bppRgb);
            using (var g = Graphics.FromImage(o)) using (var pen = new Pen(Color.FromArgb(0x12, 0xb0, 0x5c), 3))
            {
                g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; g.DrawImage(b, new Rectangle(0, 0, 520, 390));
                if (s != null) foreach (var c in s.Floor.Cells) if (s.Used.Contains(c.Id)) g.DrawRectangle(pen, c.R.X * 520f / L.Wd, c.R.Y * 390f / L.Ht, c.R.Width * 520f / L.Wd, c.R.Height * 390f / L.Ht);
            }
            return o;
        }
    }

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
        const string RUN = @"Software\Microsoft\Windows\CurrentVersion\Run", NAME = "IlpumPos";
        readonly NotifyIcon ni; readonly Link k; readonly System.Windows.Forms.Timer tm; readonly ToolStripMenuItem auto; QuietForm f; Label head, sub, msg; PictureBox pic; Button go;
        readonly EventWaitHandle again = new EventWaitHandle(false, EventResetMode.AutoReset, "IlpumPos-show"); volatile bool denied;

        public Tray(Link link)
        {
            k = link; var m = new ContextMenuStrip();
            m.Items.Add("상태 보기", null, (s, e) => Open());
            auto = new ToolStripMenuItem("컴퓨터 켤 때 자동으로 시작") { Checked = Auto() }; auto.Click += (s, e) => { SetAuto(!auto.Checked); auto.Checked = Auto(); }; m.Items.Add(auto);
            m.Items.Add(new ToolStripSeparator()); m.Items.Add("끄기", null, (s, e) => { k.Stop(); tm.Stop(); ni.Visible = false; ExitThread(); });
            Icon ic; try { ic = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { ic = SystemIcons.Application; }
            ni = new NotifyIcon { Icon = ic, Text = "일품집 포스 연결", ContextMenuStrip = m, Visible = true };
            ni.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) Open(); }; ni.BalloonTipClicked += (s, e) => Open();
            k.Denied = () => denied = true;
            tm = new System.Windows.Forms.Timer { Interval = 1000 }; tm.Tick += (s, e) => Tick(); k.Start(); tm.Start(); if (k.Key == "") Open(); else if (Auto()) SetAuto(true);
        }

        static string Home { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"ilpum-pos\ilpum-pos.exe"); } }
        static bool Auto() { try { using (var r = Registry.CurrentUser.OpenSubKey(RUN)) return r != null && r.GetValue(NAME) != null; } catch { return false; } }
        // 받은 폴더를 비워도 되게 내 자리에 한 벌 복사해 두고 그걸 자동 시작
        static void SetAuto(bool on)
        {
            try
            {
                using (var r = Registry.CurrentUser.CreateSubKey(RUN))
                {
                    if (!on) { r.DeleteValue(NAME, false); return; }
                    string me = Application.ExecutablePath; if (!string.Equals(me, Home, StringComparison.OrdinalIgnoreCase)) try { Directory.CreateDirectory(Path.GetDirectoryName(Home)); File.Copy(me, Home, true); me = Home; } catch { }
                    r.SetValue(NAME, "\"" + me + "\"");
                }
            }
            catch { }
        }

        void Tick()
        {
            if (again.WaitOne(0)) Open();
            if (denied) { denied = false; ni.ShowBalloonTip(8000, "포스 연결이 끊겼어요", "여기를 눌러 다시 연결해 주세요.", ToolTipIcon.Warning); }
            string t; lock (k.Lock) t = "포스 연결 · " + k.Head; if (t.Length > 62) t = t.Substring(0, 62); if (ni.Text != t) ni.Text = t;
            if (f != null && f.Visible) Fill();
        }

        void Open()
        {
            if (f == null)
            {
                f = new QuietForm { Text = "일품집 포스 연결", ClientSize = new Size(560, 590) };
                head = new Label { Location = new Point(18, 12), Size = new Size(524, 34), Font = new Font("맑은 고딕", 15f, FontStyle.Bold) };
                sub = new Label { Location = new Point(20, 48), Size = new Size(520, 42) };
                pic = new PictureBox { Location = new Point(20, 94), Size = new Size(520, 390), SizeMode = PictureBoxSizeMode.CenterImage, BackColor = Color.FromArgb(0xee, 0xee, 0xf3) };
                msg = new Label { Location = new Point(20, 490), Size = new Size(520, 40), ForeColor = Color.FromArgb(0x44, 0x44, 0x55) };
                go = new Button { Text = "코드 붙여넣고 연결", Location = new Point(20, 536), Size = new Size(520, 42), BackColor = Color.FromArgb(0x5b, 0x45, 0xe8), ForeColor = Color.White, FlatStyle = FlatStyle.Flat, Font = new Font("맑은 고딕", 11f, FontStyle.Bold) };
                go.FlatAppearance.BorderSize = 0; go.Click += (s, e) => Connect();
                f.Controls.AddRange(new Control[] { head, sub, pic, msg, go });
                f.FormClosing += (s, e) => { if (e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; f.Hide(); k.WantShot = false; lock (k.Lock) { if (k.Shot != null) { k.Shot.Dispose(); k.Shot = null; } } } };
            }
            k.WantShot = true; Fill(); f.Show(); f.Activate();
        }

        void Connect()
        {
            string c = ""; try { c = Clipboard.GetText(); } catch { }
            go.Enabled = false; msg.Text = "연결하는 중이에요…";
            ThreadPool.QueueUserWorkItem(_ =>
            {
                string e = k.Connect(c);
                try { f.BeginInvoke((Action)(() => { go.Enabled = true; msg.Text = e ?? "연결했어요. 이 창은 닫아도 돼요. 오른쪽 아래 아이콘으로 남아 있어요."; if (e == null) { SetAuto(true); auto.Checked = Auto(); try { Clipboard.Clear(); } catch { } } })); } catch { }
            });
        }

        void Fill()
        {
            Bitmap b; lock (k.Lock)
            {
                Set(head, k.Head); Set(sub, k.Sub); head.ForeColor = new[] { Color.FromArgb(0x33, 0x33, 0x44), Color.FromArgb(0xb3, 0x5c, 0), Color.FromArgb(0xb4, 0x23, 0x3c), Color.FromArgb(0x12, 0x7a, 0x4c) }[k.Tone];
                b = k.Shot == null ? null : new Bitmap(k.Shot);
            }
            var o = pic.Image; pic.Image = b; if (o != null) o.Dispose();
            if (msg.Text == "") msg.Text = "초록 테두리는 사용 중으로 읽은 자리예요. 이 그림은 저장하거나 보내지 않아요.";
            string t = k.Key == "" ? "코드 붙여넣고 연결" : "새 코드로 다시 연결"; if (go.Text != t) go.Text = t;
        }
        static void Set(Label l, string s) { if (l.Text != s) l.Text = s; }
    }

    static class Program
    {
        [STAThread]
        static void Main(string[] a)
        {
            try { W.SetProcessDPIAware(); } catch { }
            ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | SecurityProtocolType.Tls;      // TLS 1.2
            if (a.Length == 4 && a[0] == "--check")      // --check 그림 배치.json 결과.txt : 그림 한 장으로 시험
            {
                using (var b = new Bitmap(a[1])) { Floor t; var s = Eye.Read(b, Layout.Parse(File.ReadAllText(a[2]), true), out t); File.WriteAllText(a[3], (t == null ? "-" : t.F) + " " + (s == null ? "읽을 수 없음" : s.Sig)); }
                return;
            }
            bool first;
            using (var mx = new Mutex(true, "IlpumPos-one", out first))
            {
                if (!first) { using (var ev = new EventWaitHandle(false, EventResetMode.AutoReset, "IlpumPos-show")) ev.Set(); return; }
                Application.EnableVisualStyles(); Application.SetCompatibleTextRenderingDefault(false);
                var k = new Link(); if (a.Length == 2 && a[0] == "--site") { k.Site = a[1]; k.Test = true; }
                Application.Run(new Tray(k));
            }
        }
    }
}
