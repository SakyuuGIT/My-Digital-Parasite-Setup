# Taskbar Hider — Digital Parasite

A tiny PowerShell watchdog that keeps the Windows taskbar hidden on every monitor, for setups where [YASB](https://github.com/amnweb/yasb) replaces it. It complements the Windhawk **Taskbar auto-hide fine tuning** mod (mode *Never*), which can miss a taskbar window after an Explorer restart or a monitor change.

## Installation

1. Copy `hide-taskbar.ps1` to a permanent folder (for example `E:\Software\taskbar-hider\`).
2. Run it once to try it: `powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File hide-taskbar.ps1`.
3. To start it at every logon, create a scheduled task (no administrator rights needed):
   ```powershell
   $a = New-ScheduledTaskAction -Execute "powershell.exe" -Argument '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "E:\Software\taskbar-hider\hide-taskbar.ps1"'
   $t = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
   $s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
   Register-ScheduledTask -TaskName "HideWindowsTaskbar" -Action $a -Trigger $t -Settings $s -Force
   ```

## Notes

- Four times per second it hides `Shell_TrayWnd` and every `Shell_SecondaryTrayWnd` that is visible. A named mutex keeps a single copy running.
- The Start menu still opens with the Windows key; only the taskbar window is hidden.
- To get the taskbar back, stop the script (`Get-Process powershell` and end the one running `hide-taskbar.ps1`) and run `Disable-ScheduledTask HideWindowsTaskbar`.

---

Adapted and maintained by **Sakyuu**. Original work by the respective authors credited above.
