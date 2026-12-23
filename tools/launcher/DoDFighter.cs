// DoD Fighter launcher: updates the mod from GitHub, then starts OpenLF2 with it.
// Prebuilt as "tools/launcher/DoD Fighter.exe" (tools/launcher/build.sh; C# 5, .NET Framework 4).
//
// Everything stays in the game folder: settings and the original LF2 installer
// live in .\config (--config-dir). On the first start OpenLF2 offers to download
// the LF2 installer there itself.
//
// Update: the newest commit of a branch of github.com/Kries-Dev/DoDFighter is what the
// folder should look like. Players follow "release"; a channel.txt next to the launcher
// holding "main" follows development. "off" turns updating off. Files that differ are
// downloaded to .\config\update, checked, and only moved into place once all are there.
// No internet, no such branch: the game just starts as it is.
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;

class Updater
{
#if TEST
    const string Api = "http://127.0.0.1:8099/api/";
    const string Refs = "http://127.0.0.1:8099/refs";
    const string Raw = "http://127.0.0.1:8099/raw/";
#else
    const string Api = "https://api.github.com/repos/Kries-Dev/DoDFighter/";
    // the branches as git itself reads them: no hourly limit, unlike the API (60 per address)
    const string Refs = "https://github.com/Kries-Dev/DoDFighter/info/refs?service=git-upload-pack";
    const string Raw = "https://raw.githubusercontent.com/Kries-Dev/DoDFighter/";
#endif
    const string ModFolder = "mods/darthnox/";

    class Entry { public string Repo, Local, Sha; }

    readonly string root, staging;
    public volatile int Total, Done;
    public volatile bool Cancel;
    // set when the update stopped halfway through replacing files: the game must not start
    public volatile string Fatal;

    public Updater(string root)
    {
        this.root = root;
        staging = Path.Combine(root, "config", "update");
    }

    // where a file of the repo goes in the game folder; null = not part of the game
    static string LocalPath(string repo)
    {
        if (repo.StartsWith(ModFolder, StringComparison.Ordinal))
        {
            foreach (string part in repo.Split('/'))
                if (part == "" || part == "." || part == ".." || part.IndexOfAny(new[] { '\\', ':' }) >= 0) return null;
            return repo.Replace('/', Path.DirectorySeparatorChar);
        }
        if (repo == "tools/launcher/DoD Fighter.exe") return "DoD Fighter.exe";
        if (repo == "tools/launcher/READ ME - DoD Fighter.txt") return "READ ME - DoD Fighter.txt";
        if (repo == "tools/launcher/Play without updating.bat") return "Play without updating.bat";
        if (repo == "tools/relay/relay.exe") return "DoD Relay.exe";
        return null;
    }

    static byte[] Get(string url, string accept)
    {
        var request = (HttpWebRequest)WebRequest.Create(url);
        request.UserAgent = "DoDFighter-launcher";
        if (accept != null) request.Accept = accept;
        request.Timeout = 8000;
        request.ReadWriteTimeout = 20000;
        using (var response = request.GetResponse())
        using (var stream = response.GetResponseStream())
        using (var memory = new MemoryStream())
        {
            stream.CopyTo(memory);
            return memory.ToArray();
        }
    }

    // git's own name for a file's content
    static string GitSha(byte[] content)
    {
        byte[] head = Encoding.ASCII.GetBytes("blob " + content.Length + "\0");
        using (var sha = SHA1.Create())
        {
            sha.TransformBlock(head, 0, head.Length, null, 0);
            sha.TransformFinalBlock(content, 0, content.Length);
            return BitConverter.ToString(sha.Hash).Replace("-", "").ToLowerInvariant();
        }
    }

    static bool Matches(string path, string sha)
    {
        try { return File.Exists(path) && GitSha(File.ReadAllBytes(path)) == sha; }
        catch (IOException) { return false; }
    }

    string Channel()
    {
        string file = Path.Combine(root, "channel.txt");
        string name = File.Exists(file) ? File.ReadAllText(file).Trim() : "";
        return Regex.IsMatch(name, "^[A-Za-z0-9_-]+$") ? name : "release";
    }

    public void Run()
    {
        try { Update(); }
        catch (Exception problem) { Log("no update: " + problem.Message); }   // offline, GitHub down, ...: play what is here
    }

    // config\launcher.log: what the last few starts did
    public static void Log(string line)
    {
        try
        {
            string file = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "config", "launcher.log");
            if (File.Exists(file) && new FileInfo(file).Length > 20000) File.Delete(file);
            File.AppendAllText(file, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "  " + line + "\r\n");
        }
        catch (Exception) { }
    }

    // every version of a file this launcher installed or expected: anything else is the player's own work
    static HashSet<string> ShasIn(string tree)
    {
        var shas = new HashSet<string>();
        foreach (Match item in Regex.Matches(tree, "[0-9a-f]{40}")) shas.Add(item.Value);
        return shas;
    }

    void Update()
    {
        string channel = Channel();
        Log("channel " + channel);
        if (channel == "off") return;
        Match head = Regex.Match(Encoding.UTF8.GetString(Get(Refs, null)),
            "([0-9a-f]{40}) refs/heads/" + Regex.Escape(channel) + "[\\n\\0]");
        if (!head.Success) { Log("nothing published on this channel"); return; }
        string commit = head.Groups[1].Value;

        // the file list of a version never changes: asked for once, then kept
        string kept = Path.Combine(root, "config", "version.json");
        string tree = File.Exists(kept) ? File.ReadAllText(kept) : "";
        var known = ShasIn(tree);
        if (Value(tree, "sha") != commit)
        {
            tree = Encoding.UTF8.GetString(Get(Api + "git/trees/" + commit + "?recursive=1", null));
            if (Value(tree, "sha") != commit || Regex.IsMatch(tree, "\"truncated\"\\s*:\\s*true")) return;
            File.WriteAllText(kept, tree);
        }
        var wanted = new List<Entry>();
        foreach (Match item in Regex.Matches(tree, "\\{[^{}]*\\}"))
        {
            string text = item.Value;
            if (Value(text, "type") != "blob") continue;
            string repo = Value(text, "path"), sha = Value(text, "sha");
            string local = repo == null ? null : LocalPath(repo);
            if (local == null || sha == null) continue;
            if (!Matches(Path.Combine(root, local), sha)) wanted.Add(new Entry { Repo = repo, Local = local, Sha = sha });
        }
        Log("version " + commit.Substring(0, 8) + ", files to update: " + wanted.Count);
        if (wanted.Count == 0) return;

        Total = wanted.Count;
        foreach (Entry entry in wanted)
        {
            if (Cancel) return;
            string temporary = Path.Combine(staging, entry.Sha);
            if (!Matches(temporary, entry.Sha))
            {
                string url = Raw + commit + "/" + string.Join("/",
                    Array.ConvertAll(entry.Repo.Split('/'), part => Uri.EscapeDataString(part)));
                byte[] content = null;
                for (int attempt = 1; content == null; attempt++)
                {
                    try { content = Get(url, null); }
                    catch (WebException) { if (attempt == 3 || Cancel) throw; Thread.Sleep(1000); }
                }
                if (GitSha(content) != entry.Sha) return;
                Directory.CreateDirectory(staging);
                File.WriteAllBytes(temporary, content);
            }
            Done++;
        }
        if (Cancel) return;

        try
        {
            string saved = Path.Combine(root, "config", "replaced", DateTime.Now.ToString("yyyy-MM-dd HHmmss"));
            foreach (Entry entry in wanted)
            {
                string target = Path.Combine(root, entry.Local);
                if (File.Exists(target) && !entry.Local.EndsWith(".exe") && !known.Contains(GitSha(File.ReadAllBytes(target))))
                {
                    // changed by hand, or from before the updater: keep a copy
                    string copy = Path.Combine(saved, entry.Local);
                    Directory.CreateDirectory(Path.GetDirectoryName(copy));
                    File.Copy(target, copy, true);
                }
                Directory.CreateDirectory(Path.GetDirectoryName(target));
                if (entry.Local.EndsWith(".exe") && File.Exists(target))
                {
                    // a running program can be renamed, not overwritten
                    string old = target + ".old";
                    if (File.Exists(old)) File.Delete(old);
                    File.Move(target, old);
                }
                File.Copy(Path.Combine(staging, entry.Sha), target, true);
            }
            Directory.Delete(staging, true);
            Log("updated" + (Directory.Exists(saved) ? ", old files kept in " + saved : ""));
        }
        catch (Exception problem)
        {
            Fatal = problem.Message;
            Log("update stopped: " + problem.Message);
        }
    }

    static string Value(string json, string name)
    {
        Match match = Regex.Match(json, "\"" + name + "\"\\s*:\\s*\"((?:[^\"\\\\]|\\\\.)*)\"");
        return match.Success ? Regex.Unescape(match.Groups[1].Value.Replace("\\/", "/")) : null;
    }
}

static class Launcher
{
    static void RunUpdate(string root)
    {
        foreach (string name in new[] { "DoD Fighter.exe.old", "DoD Relay.exe.old" })
            try { File.Delete(Path.Combine(root, name)); } catch (Exception) { }

        var updater = new Updater(root);
        var worker = new Thread(updater.Run) { IsBackground = true };
        worker.Start();
        // shown at once: a slow connection or a virus scanner must not look like nothing happens
        var form = new Form { Text = "DoD Fighter", ClientSize = new Size(360, 80), MaximizeBox = false, MinimizeBox = false,
            FormBorderStyle = FormBorderStyle.FixedDialog, StartPosition = FormStartPosition.CenterScreen };
        var label = new Label { Text = "Looking for a new version...", Location = new Point(16, 14), AutoSize = true };
        var bar = new ProgressBar { Location = new Point(16, 40), Size = new Size(328, 22), Style = ProgressBarStyle.Marquee };
        form.Controls.Add(label);
        form.Controls.Add(bar);
        form.FormClosing += delegate { updater.Cancel = true; };
        form.Show();
        while (!worker.Join(30))
        {
            if (updater.Total > 0 && !form.IsDisposed)
            {
                if (bar.Style == ProgressBarStyle.Marquee)
                {
                    bar.Style = ProgressBarStyle.Blocks; bar.Maximum = updater.Total;
                    label.Text = "Downloading the newest version...";
                }
                bar.Value = Math.Min(updater.Done, bar.Maximum);
            }
            Application.DoEvents();
        }
        form.Dispose();
        if (updater.Fatal != null)
        {
            MessageBox.Show("The update could not be finished. Close DoD Fighter if it is still open, " +
                            "then start it again.\n\n" + updater.Fatal,
                            "DoD Fighter", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            Environment.Exit(1);
        }
    }

    [STAThread]
    static void Main(string[] args)
    {
        ServicePointManager.SecurityProtocol |= (SecurityProtocolType)3072;    // TLS 1.2
        string root = AppDomain.CurrentDomain.BaseDirectory;
        string exe = Path.Combine(root, "openlf2.exe");
        if (!File.Exists(exe))
        {
            MessageBox.Show("openlf2.exe is missing next to this launcher.\n" +
                            "Unzip the whole DoD Fighter folder and start it from there.",
                            "DoD Fighter", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }
        string config = Path.Combine(root, "config");
        Directory.CreateDirectory(config);
        Updater.Log("launcher started");
        RunUpdate(root);
        if (!File.Exists(Path.Combine(root, "mods", "darthnox", "package.manifest")))
        {
            MessageBox.Show("mods\\darthnox is missing and could not be downloaded.\nCheck your internet and try again.",
                            "DoD Fighter", MessageBoxButtons.OK, MessageBoxIcon.Error);
            return;
        }

        string extra = string.Join(" ", Array.ConvertAll(args, a => "\"" + a + "\""));
        var info = new ProcessStartInfo(exe,
            "--mod \"mods\\darthnox\" --config-dir \"" + config.TrimEnd('\\') + "\" " + extra)
        {
            WorkingDirectory = root,
            // a normal window: started from some shells it came up minimized, and the
            // first-run download question was then easy to miss
            UseShellExecute = true,
            WindowStyle = ProcessWindowStyle.Normal,
        };
#if TEST
        Console.WriteLine("LAUNCH " + info.Arguments);
#else
        Process.Start(info);
        Updater.Log("game started");
#endif
    }
}
