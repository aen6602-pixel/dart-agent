' DART agent server - hidden background launcher (used by the auto-start task)
' Starts "node server.mjs" in the parent (project root) folder with NO visible window.
' If a server is already running, server.mjs exits itself (port in use) - safe to run twice.
Option Explicit
Dim sh, fso, baseDir, rootDir
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
baseDir = fso.GetParentFolderName(WScript.ScriptFullName)
rootDir = fso.GetParentFolderName(baseDir)  ' server.mjs 는 상위(프로젝트 루트) 폴더에 있음
sh.CurrentDirectory = rootDir
sh.Environment("Process")("NODE_OPTIONS") = "--use-system-ca"
' window style 0 = hidden, False = do not wait for exit
sh.Run "node """ & rootDir & "\server.mjs""", 0, False
