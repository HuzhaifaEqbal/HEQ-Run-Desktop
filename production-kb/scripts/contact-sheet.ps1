# Contact sheet: one picture with a frame every N seconds of a video, each labelled with its second.
# Look at ONE image instead of watching the whole recording, then pick exact in/out points.
#   powershell -ExecutionPolicy Bypass -File contact-sheet.ps1 -Video "assets\rec.mp4" -Step 2 -Out "work\sheet-rec.png"
# Uses the ffmpeg bundled with the HEQ Run engine and .NET System.Drawing (built into Windows PowerShell 5.1).
param(
  [Parameter(Mandatory = $true)][string]$Video,
  [double]$Step = 2,
  [string]$Out = "",
  [int]$Cols = 8,
  [int]$TileW = 180,
  [double]$From = 0,
  [double]$To = -1,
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
if (-not $Out) { $Out = [IO.Path]::ChangeExtension($Video, ".sheet.png") }
$dur = [double](& $FFprobe -v error -show_entries format=duration -of csv=p=0 $Video)
if ($To -lt 0 -or $To -gt $dur) { $To = $dur }
$Out = [IO.Path]::GetFullPath($Out)
New-Item -ItemType Directory -Force ([IO.Path]::GetDirectoryName($Out)) | Out-Null
$tmp = Join-Path ([IO.Path]::GetDirectoryName($Out)) ".sheet-tmp"
New-Item -ItemType Directory -Force $tmp | Out-Null
$tiles = @()
for ($t = $From; $t -lt $To - 0.05; $t += $Step) {
  $f = Join-Path $tmp ("f{0:0000}.jpg" -f $tiles.Count)
  # -ss before -i seeks fast; no filters are used because the engine's ffmpeg build lacks some (fps, drawtext).
  & $FFmpeg -v error -y -ss ([string]::Format([Globalization.CultureInfo]::InvariantCulture, "{0:0.00}", $t)) -i $Video -frames:v 1 -q:v 4 $f
  if (Test-Path $f) { $tiles += [pscustomobject]@{ t = $t; f = $f } }
}
if (-not $tiles.Count) { throw "no frames extracted" }
$first = [Drawing.Image]::FromFile($tiles[0].f)
$TileH = [int]($TileW * $first.Height / $first.Width)
$first.Dispose()
$rows = [math]::Ceiling($tiles.Count / $Cols)
$sheet = New-Object Drawing.Bitmap ($Cols * $TileW), ($rows * $TileH)
$g = [Drawing.Graphics]::FromImage($sheet)
$g.Clear([Drawing.Color]::FromArgb(34, 34, 34))
$font = New-Object Drawing.Font "Arial", 14, ([Drawing.FontStyle]::Bold)
for ($i = 0; $i -lt $tiles.Count; $i++) {
  $img = [Drawing.Image]::FromFile($tiles[$i].f)
  $x = ($i % $Cols) * $TileW; $y = [math]::Floor($i / $Cols) * $TileH
  $g.DrawImage($img, $x, $y, $TileW, $TileH)
  $img.Dispose()
  $label = ([string]::Format([Globalization.CultureInfo]::InvariantCulture, "{0:0.0}s", $tiles[$i].t))
  $g.FillRectangle([Drawing.Brushes]::Black, $x, $y, 64, 22)
  $g.DrawString($label, $font, [Drawing.Brushes]::Yellow, $x + 3, $y + 1)
}
$g.Dispose()
$sheet.Save($Out, [Drawing.Imaging.ImageFormat]::Png)
$sheet.Dispose()
Remove-Item -Recurse -Force $tmp
"sheet: $Out  frames: $($tiles.Count)  duration: $([math]::Round($dur,2))s  step: ${Step}s"
