' Martin's Bullseye - open inbound firewall port 7799 (intranet only). Asks for admin (UAC).
Option Explicit
Dim args
args = "/c netsh advfirewall firewall delete rule name=""DART Agent 7799"" >nul 2>&1 & " & _
       "netsh advfirewall firewall add rule name=""DART Agent 7799"" dir=in action=allow protocol=TCP localport=7799 profile=domain,private & " & _
       "echo. & echo Port 7799 is now open for intranet (domain,private). & echo. & pause"
CreateObject("Shell.Application").ShellExecute "cmd", args, "", "runas", 1
