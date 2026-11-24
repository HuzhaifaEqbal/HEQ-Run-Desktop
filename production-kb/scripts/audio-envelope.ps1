# Loudness over time of any audio or video file, so you can SEE where speech, recitation, a breath or silence is.
# You cannot hear audio: use this before cutting, timing words, or choosing where a sound may start/stop.
#   powershell -ExecutionPolicy Bypass -File audio-envelope.ps1 -File "assets\r02.mp4" -Window 0.1
# Prints "second:level" (level = RMS x 1000, 0 = silence) and the voiced spans (above -Threshold of the peak).
param(
  [Parameter(Mandatory = $true)][string]$File,
  [double]$Window = 0.1,
  [double]$Threshold = 0.035,
  [double]$MergeGap = 0.26,
  [string]$FFmpeg = ""
)
$ErrorActionPreference = "Stop"
if (-not $FFmpeg) {
  $base = Join-Path $env:LOCALAPPDATA "Programs\heq-run-desktop\resources\motion\node_modules\@remotion\compositor-win32-x64-msvc"
  if ($env:HEQ_MOTION_DIR) { $base = Join-Path $env:HEQ_MOTION_DIR "node_modules\@remotion\compositor-win32-x64-msvc" }
  $FFmpeg = Join-Path $base "ffmpeg.exe"
}
$File = (Resolve-Path $File).Path
$wav = Join-Path $env:TEMP ("env-" + [guid]::NewGuid().ToString("N") + ".wav")
& $FFmpeg -v error -y -i $File -vn -ac 1 -ar 16000 -c:a pcm_s16le $wav
$b = [IO.File]::ReadAllBytes($wav); Remove-Item $wav
$o = 12; $d = 0; $n = 0
while ($o -lt $b.Length - 8) {
  $id = [Text.Encoding]::ASCII.GetString($b, $o, 4); $sz = [BitConverter]::ToInt32($b, $o + 4)
  if ($id -eq "data") { $d = $o + 8; $n = [int](($b.Length - $d) / 2); break }
  $o += 8 + $sz
}
$W = [int](16000 * $Window); $levels = New-Object System.Collections.Generic.List[double]
for ($i = 0; $i + $W -le $n; $i += $W) {
  $sum = 0.0
  for ($j = 0; $j -lt $W; $j++) { $v = [BitConverter]::ToInt16($b, $d + 2 * ($i + $j)) / 32768.0; $sum += $v * $v }
  $levels.Add([math]::Sqrt($sum / $W))
}
$inv = [Globalization.CultureInfo]::InvariantCulture
$line = ""
for ($k = 0; $k -lt $levels.Count; $k++) { $line += ("{0}:{1} " -f ($k * $Window).ToString("0.0", $inv), [int]($levels[$k] * 1000)) }
$line
$peak = ($levels | Measure-Object -Maximum).Maximum
if ($peak -le 0) { "--- silent file"; return }
$thr = $peak * $Threshold
$spans = New-Object System.Collections.Generic.List[object]; $s = -1.0
for ($k = 0; $k -lt $levels.Count; $k++) {
  if ($levels[$k] -ge $thr -and $s -lt 0) { $s = $k * $Window }
  if ($levels[$k] -lt $thr -and $s -ge 0) { $spans.Add([pscustomobject]@{ a = $s; b = $k * $Window }); $s = -1.0 }
}
if ($s -ge 0) { $spans.Add([pscustomobject]@{ a = $s; b = $levels.Count * $Window }) }
$merged = New-Object System.Collections.Generic.List[object]
foreach ($sp in $spans) {
  if ($merged.Count -gt 0 -and ($sp.a - $merged[$merged.Count - 1].b) -lt $MergeGap) { $merged[$merged.Count - 1].b = $sp.b }
  else { $merged.Add([pscustomobject]@{ a = $sp.a; b = $sp.b }) }
}
"--- voiced spans (peak level {0}, threshold {1}):" -f [int]($peak * 1000), $Threshold.ToString($inv)
foreach ($m in $merged) { "{0}s -> {1}s" -f ([math]::Round($m.a, 2)).ToString($inv), ([math]::Round($m.b, 2)).ToString($inv) }
