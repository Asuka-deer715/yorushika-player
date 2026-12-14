using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Win32;

// 独立运行：不访问播放器数据，不上传文件；报告只包含白名单内的诊断信息。
internal static class InstallerDiagnostics {
  // 读取注册表中的真实 Windows 版本与构建号，避免无清单的 .NET Framework 程序在 Win10/11 下固定返回 6.2.9200。
  internal static string WindowsVersionLabel() {
    try {
      using (RegistryKey key = Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows NT\CurrentVersion")) {
        if (key != null) {
          string build = Convert.ToString(key.GetValue("CurrentBuildNumber") ?? key.GetValue("CurrentBuild") ?? "").Trim();
          string ubr = Convert.ToString(key.GetValue("UBR") ?? "").Trim();
          string display = Convert.ToString(key.GetValue("DisplayVersion") ?? key.GetValue("ReleaseId") ?? "").Trim();
          int buildNumber;
          if (int.TryParse(build, out buildNumber)) {
            string family = buildNumber >= 22000 ? "Windows 11" : (buildNumber >= 10240 ? "Windows 10" : Convert.ToString(key.GetValue("ProductName") ?? "Windows").Trim());
            string fullBuild = string.IsNullOrEmpty(ubr) ? build : (build + "." + ubr);
            return string.IsNullOrEmpty(display) ? (family + " (Build " + fullBuild + ")") : (family + " " + display + " (Build " + fullBuild + ")");
          }
        }
      }
    } catch (Exception) {}
    return Environment.OSVersion.VersionString;
  }

  internal static string Summarize(string log) {
    var result = new StringBuilder();
    var errors = new HashSet<string>();
    foreach (string line in (log ?? "").Split('\n')) {
      Match op = Regex.Match(line, @"\b(MoveFile|MoveFileEx|DeleteFile|CreateFile|RenameFile)\b", RegexOptions.IgnoreCase);
      Match number = Regex.Match(line, @"(?:错误代码|error\s+code|code)\s*[:：]?\s*(\d+)|\((\d+)\)", RegexOptions.IgnoreCase);
      if (op.Success && number.Success) {
        string code = number.Groups[1].Success ? number.Groups[1].Value : number.Groups[2].Value;
        errors.Add(op.Value + " / Windows error " + code);
      }
      if (line.IndexOf("Installation process succeeded", StringComparison.OrdinalIgnoreCase) >= 0) errors.Add("Installation completed");
      if (line.IndexOf("User canceled the installation process", StringComparison.OrdinalIgnoreCase) >= 0) errors.Add("Installation canceled or aborted");
    }
    foreach (string item in errors) result.AppendLine(item);
    if (errors.Count == 0) result.AppendLine("No recognized install error found in log.");
    return result.ToString();
  }

  // 仅使用白名单脱敏后的诊断报告构造 GitHub Issue 预填链接，由用户在浏览器中自行核对后再决定是否提交。
  internal static string BuildIssueUrl(string report) {
    string safeBody = (report ?? "").Trim();
    if (safeBody.Length > 1200) safeBody = safeBody.Substring(0, 1200) + "\r\n...(truncated)";
    string body = "## 问题描述\r\n请简要说明安装时遇到的情况：\r\n\r\n## 自动生成的脱敏安装诊断\r\n```\r\n" + safeBody + "\r\n```\r\n";
    return "https://github.com/Asuka-deer715/yorushika-player/issues/new?labels=bug&title="
      + Uri.EscapeDataString("[安装问题] Windows 安装诊断反馈")
      + "&body="
      + Uri.EscapeDataString(body);
  }

  [STAThread] private static void Main(string[] args) {
    if (args.Length == 1 && args[0] == "--self-test") {
      string sample = "C:\\Users\\Private\\test.txt\nMoveFile 失败；错误代码 5。\nDeleteFile: file in use (32)\nInstallation process succeeded";
      string summary = Summarize(sample);
      string osLabel = WindowsVersionLabel();
      string issueUrl = BuildIssueUrl("OS: " + osLabel + "\r\n" + summary);
      bool ok = !string.IsNullOrEmpty(osLabel) && !osLabel.Contains("Users")
        && summary.Contains("MoveFile / Windows error 5")
        && summary.Contains("DeleteFile / Windows error 32")
        && summary.Contains("Installation completed")
        && !summary.Contains("Private")
        && issueUrl.StartsWith("https://github.com/Asuka-deer715/yorushika-player/issues/new?labels=bug&", StringComparison.Ordinal)
        && !issueUrl.Contains("Private")
        && issueUrl.Length <= 2400;
      Environment.Exit(ok ? 0 : 1);
    }
    Application.EnableVisualStyles();
    MessageBox.Show("此工具会让你选择并重新运行安装包，结束后保存一份诊断报告。\n报告只包含系统版本、安装结果和错误码，不包含账号、歌单或完整安装路径，也不会自动上传。", "Yorushika 安装诊断", MessageBoxButtons.OK, MessageBoxIcon.Information);
    using (var picker = new OpenFileDialog()) {
      picker.Title = "选择 Yorushika 安装包"; picker.Filter = "Yorushika 安装包 (*.exe)|*.exe";
      if (picker.ShowDialog() != DialogResult.OK) return;
      if (!Regex.IsMatch(Path.GetFileName(picker.FileName), @"^Yorushika-[0-9A-Za-z.\-]+-setup\.exe$", RegexOptions.IgnoreCase)) {
        MessageBox.Show("请选择官方 Yorushika 安装包（Yorushika-版本-setup.exe）。", "安装诊断"); return;
      }
      if (MessageBox.Show("即将重新运行所选安装包。请按正常步骤操作；出错时选择取消安装，随后保存报告。\n\n是否继续？", "安装诊断", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
      string log = Path.Combine(Path.GetTempPath(), "yorushika-install-" + Guid.NewGuid().ToString("N") + ".log");
      try {
        var start = new ProcessStartInfo(picker.FileName, "/LOG=\"" + log + "\""); start.UseShellExecute = true;
        using (Process process = Process.Start(start)) {
          if (process == null) throw new InvalidOperationException("无法启动安装器");
          process.WaitForExit();
          string text = File.Exists(log) ? File.ReadAllText(log) : "";
          using (var save = new SaveFileDialog()) {
            save.Title = "保存诊断报告"; save.Filter = "文本文件 (*.txt)|*.txt"; save.FileName = "Yorushika-安装诊断.txt";
            if (save.ShowDialog() != DialogResult.OK) return;
            string report = "Yorushika installation diagnostics\r\nOS: " + WindowsVersionLabel() + "\r\nInstaller: " + Path.GetFileName(picker.FileName) + "\r\nExit code: " + process.ExitCode + "\r\n" + Summarize(text);
            File.WriteAllText(save.FileName, report, new UTF8Encoding(true));
            if (MessageBox.Show("诊断报告已保存。\n\n是否直接在浏览器中打开 GitHub Issue 预填页面？（仅包含以上脱敏摘要，你可以先核对内容再自行提交）", "安装诊断", MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes) {
              Process.Start(new ProcessStartInfo(BuildIssueUrl(report)) { UseShellExecute = true });
            }
          }
        }
      } catch (Exception) { MessageBox.Show("无法运行安装包或保存报告，请检查文件权限后重试。", "安装诊断", MessageBoxButtons.OK, MessageBoxIcon.Error); }
      finally { try { if (File.Exists(log)) File.Delete(log); } catch (IOException) {} catch (UnauthorizedAccessException) {} }
    }
  }
}
