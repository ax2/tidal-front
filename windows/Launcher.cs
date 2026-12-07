using System;
using System.IO;
using System.Reflection;
using System.Diagnostics;
using System.Windows.Forms;

class Launcher {
    [STAThread]
    static int Main(string[] args) {
        try {
            bool verify = args.Length == 1 && args[0] == "--verify";
            string folder = verify ? Path.Combine(Environment.CurrentDirectory, "dist", "verified") :
              Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TidalFront");
            Directory.CreateDirectory(folder);
            string page = Path.Combine(folder, "TidalFront.html");
            using (var input = Assembly.GetExecutingAssembly().GetManifestResourceStream("game"))
            using (var output = File.Create(page)) input.CopyTo(output);
            if (verify) return 0;
            foreach (string root in new [] { Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),
                        Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),
                        Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData) }) {
                string edge = Path.Combine(root, @"Microsoft\Edge\Application\msedge.exe");
                if (File.Exists(edge)) {
                    Process.Start(edge, "--app=\"" + new Uri(page).AbsoluteUri + "\" --window-size=1360,840");
                    return 0;
                }
            }
            Process.Start(new ProcessStartInfo(page) { UseShellExecute = true });
            return 0;
        } catch (Exception e) {
            if (args.Length==0) MessageBox.Show(e.Message, "Tidal Front");
            return 1;
        }
    }
}
