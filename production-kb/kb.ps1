# Search the production knowledge base in one command.
#   powershell -ExecutionPolicy Bypass -File kb.ps1 -q "<arabic or english words>"   # best matches
#   powershell -ExecutionPolicy Bypass -File kb.ps1 -q "sync compass" -stage edit -type recipe
#   powershell -ExecutionPolicy Bypass -File kb.ps1 -list                       # everything, one line each
#   powershell -ExecutionPolicy Bypass -File kb.ps1 -q "recitation" -open       # also print the best entry's file
# Scores: title and keywords count most, then the summary, then the file body.
param([string]$q = "", [string]$stage = "", [string]$type = "", [int]$top = 5, [switch]$list, [switch]$open)
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$index = Get-Content -Raw -Encoding UTF8 (Join-Path $root "INDEX.json") | ConvertFrom-Json
$items = $index.entries | Where-Object { (-not $stage -or $_.stage -eq $stage -or $_.stage -eq "any") -and (-not $type -or $_.type -eq $type) }
if ($list -or -not $q) {
  $items | ForEach-Object { "{0,-22} {1,-9} {2,-7} {3}  ->  {4}" -f $_.id, $_.type, $_.stage, $_.title, $_.file }
  return
}
# Arabic-friendly normalising: drop tashkeel/tatweel, unify alef/ya/ta marbuta, lower-case Latin.
function Norm([string]$s) {
  # (written with \u escapes so the file stays ASCII: Windows PowerShell 5.1 misreads UTF-8 scripts without a BOM)
  $s = $s.ToLowerInvariant() -replace "[ً-ْـ]", ""
  $s = $s -replace "[أإآ]", [string][char]0x0627 -replace "ى", [string][char]0x064A -replace "ة", [string][char]0x0647
  return $s
}
$terms = (Norm $q).Split(" ", [StringSplitOptions]::RemoveEmptyEntries)
$scored = foreach ($e in $items) {
  $head = Norm ("$($e.title) " + ($e.keywords -join " "))
  $sum = Norm $e.summary
  $path = Join-Path $root $e.file
  $body = if (Test-Path $path) { Norm (Get-Content -Raw -Encoding UTF8 $path) } else { "" }
  $score = 0
  foreach ($t in $terms) {
    if ($head.Contains($t)) { $score += 5 }
    if ($sum.Contains($t)) { $score += 2 }
    if ($body.Contains($t)) { $score += 1 }
  }
  if ($score -gt 0) { [pscustomobject]@{ score = $score; e = $e } }
}
$best = $scored | Sort-Object score -Descending | Select-Object -First $top
if (-not $best) { "no match for '$q' - try English or Arabic synonyms, or -list"; return }
foreach ($b in $best) { "[{0}] {1}  ({2}/{3})`n    {4}`n    file: {5}" -f $b.score, $b.e.title, $b.e.type, $b.e.stage, $b.e.summary, (Join-Path $root $b.e.file) }
if ($open) { "`n===== $($best[0].e.file) ====="; Get-Content -Encoding UTF8 (Join-Path $root $best[0].e.file) }
