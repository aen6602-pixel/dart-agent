' Martin's Bullseye - show the address to give your colleagues (NOT localhost).
Option Explicit
Dim wmi, cols, nic, ip, msg
msg = ""
Set wmi = GetObject("winmgmts:\\.\root\cimv2")
Set cols = wmi.ExecQuery("Select IPAddress from Win32_NetworkAdapterConfiguration where IPEnabled=True")
For Each nic In cols
  If Not IsNull(nic.IPAddress) Then
    For Each ip In nic.IPAddress
      If InStr(ip, ":") = 0 Then   ' IPv4 only (skip IPv6)
        msg = msg & "    http://" & ip & ":7799" & vbCrLf
      End If
    Next
  End If
Next
If msg = "" Then msg = "    (No IPv4 address found - ask your IT team.)"
MsgBox "Give your colleague ONE of these (NOT localhost):" & vbCrLf & vbCrLf & msg, _
       vbInformation, "Martin's Bullseye - intranet address"
