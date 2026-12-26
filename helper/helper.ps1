# Dumb Weapons AI helper. Connects out to the game, waits for weapon ideas, and has this PC's graphics card answer them through Ollama.
# Nothing connects in. The graphics card is only used while a weapon is being made and memory is freed 10 minutes after the last one.
param([string]$Server = 'wss://dumbweapons.nanotechservices.workers.dev/helper', [string]$Ollama = 'http://127.0.0.1:11434', [string]$Model = 'gemma4:12b', [string]$KeyFile = "$PSScriptRoot\key.txt")
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$single = New-Object Threading.Mutex($false, 'DumbWeaponsAI')
try { if (-not $single.WaitOne(0)) { exit } } catch [Threading.AbandonedMutexException] { }
$log = "$PSScriptRoot\helper.log"; $utf = New-Object Text.UTF8Encoding $false
function Write-Note($t) { try { if ((Test-Path $log) -and (Get-Item $log).Length -gt 200kb) { Remove-Item $log } ; [IO.File]::AppendAllText($log, "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') $t`r`n", $utf) } catch { } }
function Get-Answer($messages) {
  $body = @{ model = $Model; messages = $messages; stream = $false; think = $false; format = 'json'; keep_alive = '10m'; options = @{ temperature = 0.7; num_ctx = 8192; num_predict = 2600 } } | ConvertTo-Json -Depth 8 -Compress
  $r = [Net.HttpWebRequest]::Create("$Ollama/api/chat"); $r.Method = 'POST'; $r.ContentType = 'application/json'; $r.Timeout = 60000; $r.ReadWriteTimeout = 60000; $r.Proxy = $null
  $b = $utf.GetBytes($body); $s = $r.GetRequestStream(); $s.Write($b, 0, $b.Length); $s.Close()
  $a = $r.GetResponse(); $t = (New-Object IO.StreamReader($a.GetResponseStream(), $utf)).ReadToEnd(); $a.Close(); ($t | ConvertFrom-Json).message.content
}
function Send-Text($ws, $t) { [void]$ws.SendAsync((New-Object ArraySegment[byte] (, $utf.GetBytes($t))), 'Text', $true, [Threading.CancellationToken]::None).GetAwaiter().GetResult() }
$wait = 3
while ($true) {
  $ws = New-Object Net.WebSockets.ClientWebSocket
  try {
    $ws.Options.SetRequestHeader('Authorization', "Bearer $((Get-Content $KeyFile -Raw).Trim())")
    if (-not $ws.ConnectAsync([Uri]$Server, [Threading.CancellationToken]::None).Wait(15000)) { throw 'no connection' }
    Write-Note 'connected'; $wait = 3; $buf = New-Object byte[] 65536; $part = New-Object IO.MemoryStream
    $task = $ws.ReceiveAsync((New-Object ArraySegment[byte] (, $buf)), [Threading.CancellationToken]::None); $hello = [DateTime]::MinValue
    while ($ws.State -eq 'Open') {
      if (([DateTime]::Now - $hello).TotalSeconds -gt 20) { Send-Text $ws '{"hello":1}'; $hello = [DateTime]::Now }
      if (-not $task.Wait(1000)) { continue }
      $got = $task.Result; if ($got.MessageType -eq 'Close') { break }
      $part.Write($buf, 0, $got.Count)
      if ($got.EndOfMessage) {
        $job = $utf.GetString($part.ToArray()) | ConvertFrom-Json; $part.SetLength(0); $clock = [Diagnostics.Stopwatch]::StartNew()
        try { $text = Get-Answer $job.messages; Write-Note "made one in $([math]::Round($clock.Elapsed.TotalSeconds, 1)) s" } catch { $text = ''; Write-Note "Ollama: $($_.Exception.Message)" }
        Send-Text $ws (@{ id = $job.id; text = [string]$text } | ConvertTo-Json -Compress)
      }
      $task = $ws.ReceiveAsync((New-Object ArraySegment[byte] (, $buf)), [Threading.CancellationToken]::None)
    }
  } catch { Write-Note $_.Exception.GetBaseException().Message } finally { $ws.Dispose() }
  Start-Sleep $wait; $wait = [math]::Min(60, $wait * 2)
}
