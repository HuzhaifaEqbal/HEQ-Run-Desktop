# Find WHEN something happens inside a screen recording, by colour, without watching it.
# Example: the qibla compass ring turns green («مواجه للقبلة»); a button turns gold; a toast appears.
#   powershell -ExecutionPolicy Bypass -File find-moment.ps1 -Video "assets\q03.mp4" -Color "#34D399" -Region "0.1,0.17,0.9,0.47" -From 7 -To 18 -Step 0.2
# Don't know the exact colour? First: -Pick 14.2 (a second where the state is visible) lists the colours in the region.
# Region = left,top,right,bottom as fractions of the frame (0..1). Prints, per sample, how many pixels match,
# then the time spans where the colour is present. Tune -Tolerance (0..255) if nothing or everything matches.
param(
  [Parameter(Mandatory = $true)][string]$Video,
  [string]$Color = "",
  [double]$Pick = -1,
  [string]$Region = "0,0,1,1",
  [double]$From = 0,
  [double]$To = -1,
  [double]$Step = 0.2,
  [int]$Tolerance = 60,
  [int]$MinPixels = 15,
  [string]$FFmpeg = ""
)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing
if (-not $FFmpeg) {
  $base = Join-Path $env:LOCALAPPDATA "Programs\heq-run-desktop\resources\motion\node_modules\@remotion\compositor-win32-x64-msvc"
  if ($env:HEQ_MOTION_DIR) { $base = Join-Path $env:HEQ_MOTION_DIR "node_modules\@remotion\compositor-win32-x64-msvc" }
  $FFmpeg = Join-Path $base "ffmpeg.exe"
}
$FFprobe = Join-Path (Split-Path $FFmpeg) "ffprobe.exe"
$Video = (Resolve-Path $Video).Path
$dur = [double](& $FFprobe -v error -show_entries format=duration -of csv=p=0 $Video)
if ($To -lt 0 -or $To -gt $dur) { $To = $dur }
$r = $Region.Split(",") | ForEach-Object { [double]::Parse($_, [Globalization.CultureInfo]::InvariantCulture) }
$tmp = Join-Path $env:TEMP ("fm-" + [guid]::NewGuid().ToString("N") + ".jpg")
if ($Pick -ge 0) {
  # Which colours are in the region at second -Pick? Use the top one as -Color.
  & $FFmpeg -v error -y -ss $Pick.ToString("0.00", [Globalization.CultureInfo]::InvariantCulture) -i $Video -frames:v 1 -q:v 5 $tmp
  $src = [Drawing.Image]::FromFile($tmp); $bmp = New-Object Drawing.Bitmap $src, 108, ([int](108 * $src.Height / $src.Width)); $src.Dispose()
  $count = @{}
  for ($y = [int]($r[1] * $bmp.Height); $y -lt [int]($r[3] * $bmp.Height); $y++) { for ($x = [int]($r[0] * $bmp.Width); $x -lt [int]($r[2] * $bmp.Width); $x++) {
    $p = $bmp.GetPixel($x, $y); $q = "#{0:X2}{1:X2}{2:X2}" -f ([int]($p.R / 24) * 24), ([int]($p.G / 24) * 24), ([int]($p.B / 24) * 24)
    $count[$q] = 1 + [int]$count[$q]
  } }
  $bmp.Dispose(); Remove-Item $tmp
  "colours in region at ${Pick}s (most common first):"
  $count.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 10 | ForEach-Object { "{0}  {1} px" -f $_.Key, $_.Value }
  return
}
if (-not $Color) { throw "give -Color, or run once with -Pick <second> to see which colours are there" }
$c = [Drawing.ColorTranslator]::FromHtml($Color)
$hits = New-Object System.Collections.Generic.List[object]
$inv = [Globalization.CultureInfo]::InvariantCulture
for ($t = $From; $t -le $To; $t += $Step) {
  & $FFmpeg -v error -y -ss $t.ToString("0.00", $inv) -i $Video -frames:v 1 -q:v 5 $tmp
  if (-not (Test-Path $tmp)) { continue }
  $src = [Drawing.Image]::FromFile($tmp)
  $bmp = New-Object Drawing.Bitmap $src, 108, ([int](108 * $src.Height / $src.Width))
  $src.Dispose()
  $x0 = [int]($r[0] * $bmp.Width); $y0 = [int]($r[1] * $bmp.Height); $x1 = [int]($r[2] * $bmp.Width) - 1; $y1 = [int]($r[3] * $bmp.Height) - 1
  $n = 0
  for ($y = $y0; $y -le $y1; $y++) { for ($x = $x0; $x -le $x1; $x++) {
    $p = $bmp.GetPixel($x, $y)
    if ([math]::Abs($p.R - $c.R) + [math]::Abs($p.G - $c.G) + [math]::Abs($p.B - $c.B) -le $Tolerance) { $n++ }
  } }
  $bmp.Dispose(); Remove-Item $tmp
  $hits.Add([pscustomobject]@{ t = [math]::Round($t, 2); n = $n })
  "{0,6}s  {1}" -f $t.ToString("0.00", $inv), $n
}
"--- spans with >= $MinPixels matching pixels:"
$start = -1.0; $prev = 0.0
foreach ($h in $hits) {
  if ($h.n -ge $MinPixels -and $start -lt 0) { $start = $h.t }
  if ($h.n -lt $MinPixels -and $start -ge 0) { "{0}s -> {1}s" -f $start.ToString($inv), $prev.ToString($inv); $start = -1.0 }
  $prev = $h.t
}
if ($start -ge 0) { "{0}s -> {1}s" -f $start.ToString($inv), $prev.ToString($inv) }
