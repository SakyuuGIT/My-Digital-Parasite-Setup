# Keeps the Windows taskbar hidden on every monitor (YASB replaces it).
# Polls 4x per second and hides Shell_TrayWnd / Shell_SecondaryTrayWnd whenever Explorer shows them again.
$created = $false
$mutex = New-Object System.Threading.Mutex($true, "Local\HideWindowsTaskbar", [ref]$created)
if (-not $created) { exit }
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class TbHide {
    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
    [DllImport("user32.dll")] static extern int GetClassName(IntPtr h, StringBuilder s, int n);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
    public static int Sweep() {
        int n = 0;
        EnumWindows(delegate(IntPtr h, IntPtr l) {
            StringBuilder s = new StringBuilder(64);
            GetClassName(h, s, 64);
            string c = s.ToString();
            if ((c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd") && IsWindowVisible(h)) { ShowWindow(h, 0); n++; }
            return true;
        }, IntPtr.Zero);
        return n;
    }
}
"@
while ($true) { [void][TbHide]::Sweep(); Start-Sleep -Milliseconds 250 }
