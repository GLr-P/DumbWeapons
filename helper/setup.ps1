# Sets up the Dumb Weapons AI helper on this PC: Ollama, the model (about 8 GB), and a small background program that starts with Windows.
# To undo it: Remove.cmd in the same folder. It leaves Ollama installed.
param([switch]$Remove, [string]$Extra)
$ErrorActionPreference = 'Stop'; $model = 'gemma4:12b'
$dir = "$env:USERPROFILE\Dumb Weapons AI"; $link = "$([Environment]::GetFolderPath('Startup'))\Dumb Weapons AI.lnk"
function Stop-Helper { Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -like '*Dumb Weapons AI\helper.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force } }
if ($Remove) { Stop-Helper; if (Test-Path $link) { Remove-Item $link }; foreach ($f in 'helper.ps1', 'key.txt', 'helper.log') { if (Test-Path "$dir\$f") { Remove-Item "$dir\$f" } }; Write-Host 'Removed. Ollama is still installed.' -ForegroundColor Green; return }
try {
  $gpu = (Get-CimInstance Win32_VideoController | Select-Object -ExpandProperty Name) -join ', '; Write-Host "Graphics: $gpu"
  $exe = "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe"
  if (-not (Test-Path $exe)) { $c = Get-Command ollama -ErrorAction SilentlyContinue; if ($c) { $exe = $c.Source } else { Write-Host 'Installing Ollama...'; winget install --id Ollama.Ollama -e --silent --accept-source-agreements --accept-package-agreements; if (-not (Test-Path $exe)) { throw 'Ollama did not install.' } } }
  $up = { try { [void](Invoke-RestMethod 'http://127.0.0.1:11434/api/version' -TimeoutSec 3); $true } catch { $false } }
  if (-not (& $up)) { Start-Process $exe 'serve' -WindowStyle Hidden; foreach ($i in 1..30) { if (& $up) { break }; Start-Sleep 1 } }
  if (-not (& $up)) { throw 'Ollama is installed but does not answer.' }
  Write-Host "Downloading the model ($model, about 8 GB)..."; & $exe pull $model; if ($LASTEXITCODE) { throw 'The model did not download.' }
  if ($Extra) {
    $free = (Get-PSDrive ($env:USERPROFILE.Substring(0, 1))).Free / 1GB; if ($free -lt 25) { throw ('Only {0:N0} GB free on this drive. The bigger model needs 14, keep at least 25 free.' -f $free) }
    Write-Host "Downloading the bigger model ($Extra, about 14 GB)..."; & $exe pull $Extra; if ($LASTEXITCODE) { throw 'The bigger model did not download. Run this again, it continues where it stopped.' }
  }
  Stop-Helper; New-Item -ItemType Directory -Force $dir | Out-Null; Copy-Item "$PSScriptRoot\helper.ps1", "$PSScriptRoot\key.txt" $dir -Force
  $s = (New-Object -ComObject WScript.Shell).CreateShortcut($link); $s.TargetPath = "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe"; $s.Arguments = "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$dir\helper.ps1`""; $s.WindowStyle = 7; $s.Save()
  Write-Host 'Testing the graphics card...'; $t = Invoke-RestMethod 'http://127.0.0.1:11434/api/generate' -Method Post -TimeoutSec 180 -ContentType 'application/json' -Body (@{ model = $model; prompt = 'Describe a goose in 120 words.'; stream = $false; think = $false } | ConvertTo-Json)
  Write-Host ("{0:N0} words a second or so, {1}" -f ($t.eval_count / ($t.eval_duration / 1e9) * 0.75), ((& $exe ps | Select-Object -Last 1) -replace '\s{2,}', ' | '))
  Start-Process explorer.exe "`"$link`""; Start-Sleep 7; $said = if (Test-Path "$dir\helper.log") { Get-Content "$dir\helper.log" -Tail 1 } else { 'nothing yet' }; Write-Host "Helper says: $said"
  if ($said -like '*connected') { Write-Host 'Done. Dumb Weapons now builds weapons on this PC whenever it is on.' -ForegroundColor Green } else { Write-Host 'The helper is running but not connected yet. Send Claude the line above.' -ForegroundColor Yellow }
} catch { Write-Host "Stopped: $($_.Exception.Message)" -ForegroundColor Red }
