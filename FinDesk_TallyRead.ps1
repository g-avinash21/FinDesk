# FinDesk_TallyRead.ps1 : reads ledger balances from TallyPrime without any screen, in small steps.
#
#   powershell -ExecutionPolicy Bypass -File FinDesk_TallyRead.ps1 -FY 2025-26
#
# It only READS. Nothing is created, altered or deleted in TallyPrime.
# TallyPrime must be open with the company loaded (F1 Help > Settings > Connectivity: acts as Server/Both, port 9000).
# Result:  FinDesk_Export.txt  (drop it on FinDesk > More > Data intake)
#          FinDesk_TallyRead.log  (what was asked, how long each step took; no amounts)
#
# Why small steps: asking TallyPrime for every ledger balance in one request can freeze it on a large company.
# Here each request covers one primary group, has its own time limit, and the script stops at the first step
# that does not answer instead of piling more requests on a busy TallyPrime.
param(
  [Parameter(Mandatory = $true)][string]$FY,          # e.g. 2025-26
  [int]$Port = 9000,
  [string]$Company = '',                              # blank = the company currently active in TallyPrime
  [string]$Out = '',
  [int]$StepSeconds = 60,                             # time limit for each request
  [switch]$NoStock                                    # skip stock items (closing stock is then taken from the Stock-in-Hand ledgers)
)
$ErrorActionPreference = 'Stop'
if ($FY -notmatch '^(\d{4})-(\d{2})$') { Write-Output 'FY must look like 2025-26'; exit 2 }
$y0 = [int]$Matches[1]; $from = "01-Apr-$y0"; $to = "31-Mar-$($y0 + 1)"   # TallyPrime applies the period only when the dates are sent as TYPE="Date"
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Out) { $Out = Join-Path $here 'FinDesk_Export.txt' }
$logFile = Join-Path (Split-Path -Parent $Out) 'FinDesk_TallyRead.log'
$utf8 = New-Object Text.UTF8Encoding($false)
$log = New-Object Collections.Generic.List[string]
function Add-Log([string]$s) { $line = (Get-Date).ToString('HH:mm:ss') + '  ' + $s; $log.Add($line); Write-Output $line }
function Save-Log { [IO.File]::WriteAllLines($logFile, $log, $utf8) }
function Esc-Xml([string]$s) { return $s.Replace('&', '&amp;').Replace('<', '&lt;').Replace('>', '&gt;') }

# one request to TallyPrime with a time limit; returns the reply text, or $null when it did not answer in time
function Send-Tally([string]$xml, [int]$seconds) {
  $req = [Net.HttpWebRequest]::Create("http://127.0.0.1:$Port/")
  $req.Method = 'POST'; $req.ContentType = 'text/xml; charset=utf-8'; $req.Timeout = $seconds * 1000; $req.ReadWriteTimeout = $seconds * 1000; $req.KeepAlive = $false
  $bytes = $utf8.GetBytes($xml); $req.ContentLength = $bytes.Length
  try {
    $rs = $req.GetRequestStream(); $rs.Write($bytes, 0, $bytes.Length); $rs.Close()
    $resp = $req.GetResponse(); $rd = New-Object IO.StreamReader($resp.GetResponseStream(), $utf8); $txt = $rd.ReadToEnd(); $rd.Close(); $resp.Close()
    return $txt
  } catch [Net.WebException] {
    if ($_.Exception.Status -eq [Net.WebExceptionStatus]::Timeout) { return $null }
    throw
  }
}
function Read-Xml([string]$txt) { $clean = [regex]::Replace($txt, '&#\d+;', ' '); $clean = [regex]::Replace($clean, '[\x00-\x08\x0B\x0C\x0E-\x1F]', ' '); $d = New-Object Xml.XmlDocument; $d.LoadXml($clean); return $d }
function Node-Text($node, [string]$tag) { $n = $node.SelectSingleNode($tag); if ($n) { return $n.InnerText.Trim() } return '' }
# Tally XML: a debit balance is negative. Output: absolute amount and Dr / Cr.
function Split-Amount([string]$s) {
  $t = $s.Trim(); if (-not $t) { return @('0', 'Dr') }
  $v = 0.0; $num = [regex]::Replace($t, '[^0-9.\-]', ''); [void][double]::TryParse($num, [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$v)
  $side = if ($t -match '(?i)\bdr\b') { 'Dr' } elseif ($t -match '(?i)\bcr\b') { 'Cr' } elseif ($v -lt 0) { 'Dr' } else { 'Cr' }
  return @([Math]::Abs($v).ToString('0.00', [Globalization.CultureInfo]::InvariantCulture), $side)
}
function Stop-Run([string]$why, [int]$code) { Add-Log "STOPPED: $why"; Save-Log; exit $code }

Add-Log "FinDesk Tally reader. Period 01-04-$y0 to 31-03-$($y0 + 1). Port $Port. Read-only."

# step 1: is TallyPrime answering at all
try { $ping = Invoke-WebRequest -Uri "http://127.0.0.1:$Port/" -UseBasicParsing -TimeoutSec 8 } catch { Stop-Run "TallyPrime is not answering on port $Port. Open TallyPrime with the company loaded and check F1 > Settings > Connectivity." 3 }
Add-Log 'Step 1 ok: TallyPrime is answering.'

$sv = "<SVEXPORTFORMAT>`$`$SysName:XML</SVEXPORTFORMAT><SVFROMDATE TYPE=`"Date`">$from</SVFROMDATE><SVTODATE TYPE=`"Date`">$to</SVTODATE>"
function New-Request([string]$id, [string]$collection, [string]$extraStatic) {
  return "<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>$id</ID></HEADER><BODY><DESC><STATICVARIABLES>$sv$extraStatic</STATICVARIABLES><TDL><TDLMESSAGE>$collection</TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>"
}
function Invoke-Step([string]$name, [string]$xml) {
  $sw = [Diagnostics.Stopwatch]::StartNew(); $txt = Send-Tally $xml $StepSeconds; $sw.Stop()
  if ($null -eq $txt) { Stop-Run "$name did not answer in $StepSeconds seconds. TallyPrime may still be working on it: wait until its window responds again before retrying (try -StepSeconds 180). Nothing was written." 4 }
  if ($txt -match '<LINEERROR>([^<]*)</LINEERROR>') { Stop-Run "$name was refused by TallyPrime: $($Matches[1])" 5 }
  return @{ xml = (Read-Xml $txt); ms = $sw.ElapsedMilliseconds; size = $txt.Length }
}

# step 2: which company
if (-not $Company) {
  $txt = Send-Tally '<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Function</TYPE><ID>$$String</ID></HEADER><BODY><DESC><FUNCPARAMLIST><PARAM>##SVCurrentCompany</PARAM></FUNCPARAMLIST></DESC></BODY></ENVELOPE>' 20
  if ($null -eq $txt) { Stop-Run 'TallyPrime did not answer when asked for the active company.' 4 }
  if ($txt -match '<RESULT[^>]*>([^<]*)</RESULT>') { $Company = [Net.WebUtility]::HtmlDecode($Matches[1]).Trim() }
  if (-not $Company) { Stop-Run 'No company is open in TallyPrime.' 6 }
}
$co = "<SVCURRENTCOMPANY>$(Esc-Xml $Company)</SVCURRENTCOMPANY>"
Add-Log "Step 2 ok: company found (name has $($Company.Length) characters)."

# warn when TallyPrime itself is set to a different period
function Get-TallyVar([string]$v) { $t = Send-Tally ('<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Function</TYPE><ID>$$String</ID></HEADER><BODY><DESC><FUNCPARAMLIST><PARAM>' + $v + '</PARAM></FUNCPARAMLIST></DESC></BODY></ENVELOPE>') 15; if ($t -and $t -match '<RESULT[^>]*>([^<]*)</RESULT>') { return $Matches[1].Trim() } return '' }
function Norm-Date([string]$s) { if ($s -match '^(\d{1,2})-([A-Za-z]{3})[a-z]*-(\d{2,4})$') { return ([int]$Matches[1]).ToString() + '-' + $Matches[2].ToLower() + '-' + $Matches[3].Substring($Matches[3].Length - 2) } return '' }
$pf = Get-TallyVar '##SVFromDate'; $pt = Get-TallyVar '##SVToDate'
if ((Norm-Date $pf) -and (Norm-Date $pt) -and ((Norm-Date $pf) -ne (Norm-Date $from) -or (Norm-Date $pt) -ne (Norm-Date $to))) { Add-Log "WARNING: TallyPrime is set to $pf to $pt, but you asked for $from to $to. Figures are read for $from to $to. Check that this is the year you want." }

# step 3: groups (names only, no balances: light)
$r = Invoke-Step 'Step 3 (groups)' (New-Request 'FSGroups' '<COLLECTION NAME="FSGroups" ISMODIFY="No"><TYPE>Group</TYPE><NATIVEMETHOD>Name</NATIVEMETHOD><NATIVEMETHOD>Parent</NATIVEMETHOD></COLLECTION>' $co)
$parentOf = @{}
foreach ($g in $r.xml.SelectNodes('//GROUP')) { $n = $g.GetAttribute('NAME'); if (-not $n) { $n = Node-Text $g 'NAME' }; if ($n) { $parentOf[$n] = (Node-Text $g 'PARENT') } }
if ($parentOf.Count -eq 0) { Stop-Run 'TallyPrime returned no groups. Is the right company open?' 6 }
function Get-Primary([string]$g) { $seen = 0; $cur = $g; while ($parentOf.ContainsKey($cur) -and $parentOf[$cur] -and $parentOf[$cur] -notmatch '^\W*Primary$' -and $seen -lt 30) { $cur = $parentOf[$cur]; $seen++ }; return $cur }
$known = 'sales accounts','purchase accounts','direct expenses','direct incomes','indirect expenses','indirect incomes','secured loans','bank od a/c','bank occ a/c','unsecured loans','loans (liability)','sundry creditors','duties & taxes','provisions','current liabilities','fixed assets','investments','stock-in-hand','deposits (asset)','loans & advances (asset)','sundry debtors','cash-in-hand','bank accounts','current assets','capital account','reserves & surplus','suspense a/c','misc. expenses (asset)','branch / divisions'
function Get-Near([string]$g) { $seen = 0; $cur = $g; while ($cur -and $seen -lt 30) { if ($known -contains $cur.ToLower().Trim()) { return $cur }; if (-not $parentOf.ContainsKey($cur) -or -not $parentOf[$cur] -or $parentOf[$cur] -match '^\W*Primary$') { break }; $cur = $parentOf[$cur]; $seen++ }; return '' }
$primaries = @($parentOf.Keys | Where-Object { -not $parentOf[$_] -or $parentOf[$_] -match '^\W*Primary$' } | Sort-Object)
Add-Log "Step 3 ok: $($parentOf.Count) groups, $($primaries.Count) primary groups, $($r.ms) ms."

# step 4: ledger balances, one primary group at a time
$lines = New-Object Collections.Generic.List[string]; $lines.Add('C|' + $Company); $lines.Add("P|$from|$to")
$total = 0; $i = 0
foreach ($pg in $primaries) {
  $i++
  $coll = '<COLLECTION NAME="FSLed" ISMODIFY="No"><TYPE>Ledger</TYPE><CHILDOF>' + (Esc-Xml $pg) + '</CHILDOF><BELONGSTO>Yes</BELONGSTO><NATIVEMETHOD>Name</NATIVEMETHOD><NATIVEMETHOD>Parent</NATIVEMETHOD><NATIVEMETHOD>OpeningBalance</NATIVEMETHOD><NATIVEMETHOD>ClosingBalance</NATIVEMETHOD></COLLECTION>'
  $r = Invoke-Step "Step 4.$i (ledgers under '$pg')" (New-Request 'FSLed' $coll $co)
  $n = 0
  foreach ($l in $r.xml.SelectNodes('//LEDGER')) {
    $name = $l.GetAttribute('NAME'); if (-not $name) { $name = Node-Text $l 'NAME' }; if (-not $name) { continue }
    $par = Node-Text $l 'PARENT'; $op = Split-Amount (Node-Text $l 'OPENINGBALANCE'); $cl = Split-Amount (Node-Text $l 'CLOSINGBALANCE')
    $prim = if ($par) { Get-Primary $par } else { $pg }
    $lines.Add(('L|' + ($name -replace '\|', '/') + '|' + ($par -replace '\|', '/') + '|' + ($prim -replace '\|', '/') + '|' + $op[0] + '|' + $op[1] + '|' + $cl[0] + '|' + $cl[1] + '|' + ((Get-Near $par) -replace '\|', '/'))); $n++
  }
  $total += $n; Add-Log "Step 4.$i ok: '$pg' $n ledgers, $($r.ms) ms."
}
if ($total -eq 0) { Stop-Run 'No ledgers were returned.' 6 }

# step 4b: Profit & Loss A/c and Difference in opening balances sit directly under Primary, in no group, so they are read by name
$txt = Send-Tally (New-Request 'FSPrim' '<COLLECTION NAME="FSPrim" ISMODIFY="No"><TYPE>Ledger</TYPE><FILTERS>FSPrimF</FILTERS><NATIVEMETHOD>Name</NATIVEMETHOD><NATIVEMETHOD>Parent</NATIVEMETHOD><NATIVEMETHOD>OpeningBalance</NATIVEMETHOD><NATIVEMETHOD>ClosingBalance</NATIVEMETHOD></COLLECTION><SYSTEM TYPE="Formulae" NAME="FSPrimF">$Name = "Profit &amp; Loss A/c" OR $Name = "Difference in Opening Balances" OR $Name = "Diff. in Opening Balances"</SYSTEM>' $co) $StepSeconds
if ($null -eq $txt) { Add-Log "Step 4b skipped: Profit & Loss A/c did not answer in $StepSeconds seconds. Surplus brought forward is not in the file." }
elseif ($txt -match '<LINEERROR>') { Add-Log 'Step 4b skipped: TallyPrime refused the request. Surplus brought forward is not in the file.' }
else { $k = 0
  foreach ($l in (Read-Xml $txt).SelectNodes('//LEDGER')) {
    $name = $l.GetAttribute('NAME'); if (-not $name) { $name = Node-Text $l 'NAME' }; if (-not $name) { continue }
    $op = Split-Amount (Node-Text $l 'OPENINGBALANCE'); $cl = Split-Amount (Node-Text $l 'CLOSINGBALANCE')
    $lines.Add('L|' + ($name -replace '\|', '/') + '||Primary|' + $op[0] + '|' + $op[1] + '|' + $cl[0] + '|' + $cl[1] + '|'); $k++
  }
  Add-Log "Step 4b ok: $k ledger(s) directly under Primary." }

# step 5: stock (optional; a slow or missing answer does not spoil the ledger file)
if (-not $NoStock) {
  $sw = [Diagnostics.Stopwatch]::StartNew()
  $txt = Send-Tally (New-Request 'FSStock' '<COLLECTION NAME="FSStock" ISMODIFY="No"><TYPE>Stock Item</TYPE><NATIVEMETHOD>Name</NATIVEMETHOD><NATIVEMETHOD>OpeningValue</NATIVEMETHOD><NATIVEMETHOD>ClosingValue</NATIVEMETHOD></COLLECTION>' $co) $StepSeconds
  if ($null -eq $txt) { Add-Log "Step 5 skipped: stock items did not answer in $StepSeconds seconds. Enter opening and closing stock in FinDesk by hand. Wait for TallyPrime to respond again before using it." }
  else { try { $sx = Read-Xml $txt; $so = 0.0; $sc = 0.0; $k = 0
      foreach ($s in $sx.SelectNodes('//STOCKITEM')) { $so += [double](Split-Amount (Node-Text $s 'OPENINGVALUE'))[0]; $sc += [double](Split-Amount (Node-Text $s 'CLOSINGVALUE'))[0]; $k++ }
      $inv = [Globalization.CultureInfo]::InvariantCulture; if ($k) { $lines.Add('S|' + $so.ToString('0.00', $inv) + '|' + $sc.ToString('0.00', $inv)) }
      Add-Log "Step 5 ok: $k stock items, $($sw.ElapsedMilliseconds) ms." } catch { Add-Log 'Step 5 skipped: the stock reply could not be read.' } }
}

[IO.File]::WriteAllLines($Out, $lines, $utf8)
Add-Log "Done: $total ledgers written to $Out"
Save-Log
exit 0
