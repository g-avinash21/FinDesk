@echo off
setlocal
title FinSuite Auto
set "FSHOME=%LOCALAPPDATA%\FinSuite"
set "SELF=%FSHOME%\FinSuite Auto.bat"
set "PS1=%FSHOME%\bridge.ps1"
set "STARTUP=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "TALLY=C:\Program Files\TallyPrime\tally.exe"
set "TPORT=9000"
set "BPORT=9190"
if /i "%~1"=="uninstall" goto uninstall
if /i "%~1"=="doctor" goto doctor
echo.
echo  FinSuite Auto - lets FinSuite read from TallyPrime on this PC only (127.0.0.1). Concept by Avinash G.
echo.
rem ---- 1. one copy only, in %LOCALAPPDATA%\FinSuite ----
if not exist "%FSHOME%" mkdir "%FSHOME%"
if /i not "%~f0"=="%SELF%" copy /y "%~f0" "%SELF%" >nul
powershell -NoProfile -Command "$t=[IO.File]::ReadAllText('%SELF%'); $p=$t.Substring($t.LastIndexOf('#'+'##BRIDGE###')); [IO.File]::WriteAllText('%PS1%', ('$env:BPORT=''%BPORT%''; $env:TPORT=''%TPORT%''' + [char]13 + [char]10 + $p), (New-Object Text.UTF8Encoding $true))"
rem ---- 2. one startup entry: the bridge runs hidden at every login ----
del "%STARTUP%\FinSuite Auto.lnk" 2>nul
powershell -NoProfile -Command "$w=New-Object -ComObject WScript.Shell; $s=$w.CreateShortcut('%STARTUP%\FinSuite Auto.lnk'); $s.TargetPath='powershell.exe'; $s.Arguments='-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File \"%PS1%\"'; $s.WorkingDirectory='%FSHOME%'; $s.WindowStyle=7; $s.Save(); $r=$w.CreateShortcut('%FSHOME%\Remove FinSuite Auto.lnk'); $r.TargetPath='%SELF%'; $r.Arguments='uninstall'; $r.Save()"
rem ---- 3. TallyPrime and FinSuite ----
tasklist /fi "imagename eq tally.exe" | find /i "tally.exe" >nul || (if exist "%TALLY%" start "" "%TALLY%")
for %%F in ("%~dp0*FinSuite*.html" "%~dp0..\*FinSuite*.html") do if exist "%%~F" ( start "" "%%~F" & goto run )
:run
rem ---- 4. start the bridge now, hidden (if it is already running this does nothing) ----
start "" powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%PS1%"
echo  Done. The bridge runs in the background now and starts by itself at every Windows login - no window, nothing to keep open.
echo  Kept at: %FSHOME%   (to remove it: open that folder and double-click "Remove FinSuite Auto")
echo  TallyPrime setting (once): F1 Help ^> Settings ^> Connectivity ^> Client/Server: Both or Server, port %TPORT%.
timeout /t 8 >nul
rem ---- 5. the downloaded copy is not needed any more: delete it so Downloads does not fill up ----
if /i "%~f0"=="%SELF%" goto cleandl
if /i not "%~dp0"=="%USERPROFILE%\Downloads\" goto :eof
(goto) 2>nul & del /q "%USERPROFILE%\Downloads\*FinSuite Auto*.bat" 2>nul & del "%~f0" 2>nul
:cleandl
del /q "%USERPROFILE%\Downloads\*FinSuite Auto*.bat" 2>nul
goto :eof

:uninstall
del "%STARTUP%\FinSuite Auto.lnk" 2>nul
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='powershell.exe'\" | Where-Object { $_.CommandLine -like '*FinSuite\bridge.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
echo  FinSuite Auto removed: it will not start at login any more.
del "%PS1%" 2>nul
del "%FSHOME%\Remove FinSuite Auto.lnk" 2>nul
timeout /t 5 >nul
(goto) 2>nul & del "%SELF%"

:doctor
echo  Checks:
if exist "%TALLY%" (echo   [ok] TallyPrime found) else (echo   [!!] TallyPrime not at %TALLY%)
tasklist /fi "imagename eq tally.exe" | find /i "tally.exe" >nul && (echo   [ok] TallyPrime is running) || (echo   [!!] TallyPrime is not running)
powershell -NoProfile -Command "try{Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 http://127.0.0.1:%BPORT%/api/ping | Out-Null; Write-Host '   [ok] Bridge is running'}catch{Write-Host '   [!!] Bridge not running - double-click this file'}"
if exist "%STARTUP%\FinSuite Auto.lnk" (echo   [ok] Starts at Windows login) else (echo   [--] Not set to start at login)
pause
goto :eof

###BRIDGE###
# FinSuite local bridge - Concept by Avinash G
# Forwards browser requests to TallyPrime's HTTP port with CORS headers. Listens on 127.0.0.1 only.


$Port=[int]$env:BPORT; $TallyPort=[int]$env:TPORT; $ImportFile=""
$tally = "http://127.0.0.1:$TallyPort"
function Send-Tally([string]$body, [int]$tp = $TallyPort) {
  $bytes = [Text.Encoding]::UTF8.GetBytes($body)
  return (Invoke-WebRequest -Uri "http://127.0.0.1:$tp" -Method Post -Body $bytes -ContentType 'text/xml; charset=utf-8' -UseBasicParsing -TimeoutSec 180).Content
}
if ($ImportFile) {
  $xml = Get-Content -Raw -Encoding UTF8 $ImportFile
  $resp = Send-Tally $xml
  Write-Host $resp
  exit
}
# Clicking inside this window must never pause the bridge (Windows "Select" / QuickEdit mode freezes it)
try { Add-Type -Namespace TD -Name Con -MemberDefinition '[DllImport("kernel32.dll")] public static extern IntPtr GetStdHandle(int h); [DllImport("kernel32.dll")] public static extern bool GetConsoleMode(IntPtr h, out uint m); [DllImport("kernel32.dll")] public static extern bool SetConsoleMode(IntPtr h, uint m);'
      $h = [TD.Con]::GetStdHandle(-10); $m = 0; [void][TD.Con]::GetConsoleMode($h, [ref]$m); [void][TD.Con]::SetConsoleMode($h, (($m -band (-bnot 0x40)) -bor 0x80)) } catch {}
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
try { $listener.Start() } catch {
  Write-Host "FinSuite Auto is already running in another window (port $Port is taken). Close the extra window - only one is needed." -ForegroundColor Yellow
  Start-Sleep -Seconds 15; exit 1 }
Write-Host "FinSuite bridge running on http://127.0.0.1:$Port  ->  TallyPrime $tally   (Ctrl+C to stop)" -ForegroundColor Green
while ($listener.IsListening) {
  $ctx = $listener.GetContext(); $req = $ctx.Request; $res = $ctx.Response
  # Only this file (Origin: null) or localhost pages may use the bridge - websites cannot write to your Tally
  $origin = $req.Headers['Origin']
  $allowed = (-not $origin) -or ($origin -eq 'null') -or ($origin -match '^https?://(localhost|127\.0\.0\.1)(:\d+)?$') -or ($origin -eq 'https://g-avinash21.github.io')
  if ($origin -and $allowed) { $res.Headers.Add('Access-Control-Allow-Origin', $origin); $res.Headers.Add('Vary', 'Origin') }
  $res.Headers.Add('Access-Control-Allow-Headers', 'Content-Type, X-Tally-Port')
  $res.Headers.Add('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
  if ($allowed) { $res.Headers.Add('Access-Control-Allow-Private-Network', 'true') }
  $code = 200; $ctype = 'application/json'; $out = ''
  try {
    $path = $req.Url.AbsolutePath
    if (-not $allowed) { $code = 403; $out = '{"error":"origin not allowed"}' }
    elseif ($req.HttpMethod -eq 'OPTIONS') { $out = '' }
    elseif ($path -eq '/api/tally' -and $req.HttpMethod -eq 'POST') {
      $reader = New-Object System.IO.StreamReader($req.InputStream, [Text.Encoding]::UTF8)
      # several TallyPrime instances: the page names the port (9000-9099 on this PC only)
      $tp = $TallyPort; $hp = $req.Headers['X-Tally-Port']; if ($hp -match '^90\d\d$') { $tp = [int]$hp }
      $out = Send-Tally ($reader.ReadToEnd()) $tp; $ctype = 'text/xml; charset=utf-8'
      Write-Host ("[{0}] Forwarded request to Tally" -f (Get-Date -Format 'HH:mm:ss'))
    }
    elseif ($path -eq '/api/ping') { $out = '{"ok":true}' }
    elseif ($path -eq '/api/drafts') { $out = '{"drafts":[]}' }
    else { $code = 404; $out = '{"error":"not found"}' }
  } catch {
    $code = 502; $out = '{"error":"' + ($_.Exception.Message -replace '"', "'") + '"}'
  }
  $buf = [Text.Encoding]::UTF8.GetBytes($out)
  $res.StatusCode = $code; $res.ContentType = $ctype; $res.ContentLength64 = $buf.Length
  # the page may have given up (timeout / closed tab): never let that stop the bridge
  try { $res.OutputStream.Write($buf, 0, $buf.Length); $res.Close() } catch { try { $res.Abort() } catch {} }
}
