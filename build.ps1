# Builds FinSuite.html: the whole application (styles, font, libraries, scripts) in one file.
# Run after any change:  powershell -File build.ps1
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$utf8 = New-Object System.Text.UTF8Encoding($false)
function Get-Text($rel) { [IO.File]::ReadAllText((Join-Path $root $rel), $utf8) }
function Protect-Script($js) { $js -replace '</script', '<\/script' }
$html = Get-Text 'index.html'
$font = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root 'lib\fonts\inter.woff2')))
$css = "<style>@font-face{font-family:'Inter';font-style:normal;font-weight:400 700;font-display:swap;src:url(data:font/woff2;base64,$font) format('woff2')}</style>"
$tag = '<link rel="stylesheet" href="lib/fonts/fonts.css">'
if ($html.IndexOf($tag) -lt 0) { throw 'font link not found' }
$html = $html.Replace($tag, $css)
# icon: inline as data URIs so the single file carries its own logo
$png = 'data:image/png;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root 'icon.png'))); $svgi = 'data:image/svg+xml;base64,' + [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root 'icon.svg')))
if ($html.IndexOf('href="icon.png"') -lt 0) { throw 'icon link not found' }
$html = $html.Replace('href="icon.png"', 'href="' + $png + '"').Replace('href="icon.svg"', 'href="' + $svgi + '"')
$worker = '<script type="text/plain" id="pdfWorkerSrc">' + (Protect-Script (Get-Text 'lib\pdf.worker.min.js')) + '</script>' +
  "<script>window.FS_BAT = '" + [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root 'FinSuite Auto.bat'))) + "';</script>" + "<script>window.FS_WORKER = URL.createObjectURL(new Blob([document.getElementById('pdfWorkerSrc').textContent], { type: 'text/javascript' }));</script>"
$first = $true
$html = [regex]::Replace($html, '<script src="([^"]+)"></script>', {
  param($m) $body = '<script>' + (Protect-Script (Get-Text ($m.Groups[1].Value -replace '/', '\'))) + "`n</script>"
  if ($script:first) { $script:first = $false; $worker + "`n" + $body } else { $body } })
if ($html -match '<script src=') { throw 'a script was not inlined' }
$out = Join-Path $root 'FinSuite.html'
[IO.File]::WriteAllText($out, $html, $utf8)
'{0}  {1:N0} KB' -f $out, ((Get-Item $out).Length / 1KB)
$sha = (Get-FileHash $out -Algorithm SHA256).Hash.ToLower()
[IO.File]::WriteAllText(($out + '.sha256'), $sha + '  FinSuite.html' + "`n", $utf8)
'SHA-256  ' + $sha
