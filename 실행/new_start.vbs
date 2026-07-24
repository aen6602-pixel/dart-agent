' Martin's Bullseye - start the server (visible window) and open the browser.
' Double-click to run. VBS works regardless of line endings (unlike .bat).
Option Explicit
Dim sh, fso, baseDir, rootDir
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
rootDir = fso.GetParentFolderName(baseDir)  ' server.mjs 는 상위(프로젝트 루트) 폴더에 있음
sh.CurrentDirectory = rootDir
sh.Environment("Process")("NODE_OPTIONS") = "--use-system-ca"
' Visible console; window stays open so you can read the address banner / logs.
sh.Run "cmd /k chcp 65001 >nul & node """ & rootDir & "\server.mjs""", 1, False
WScript.Sleep 1500
CreateObject("Shell.Application").ShellExecute "http://localhost:7799"
