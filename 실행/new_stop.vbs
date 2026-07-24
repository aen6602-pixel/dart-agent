' Martin's Bullseye - stop the server (ends all node processes on this PC).
Option Explicit
Dim sh
Set sh = CreateObject("WScript.Shell")
sh.Run "taskkill /f /im node.exe", 0, True
MsgBox "Martin's Bullseye server stopped." & vbCrLf & "(All node processes were ended.)", _
       vbInformation, "Martin's Bullseye - stop"
