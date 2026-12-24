# Renders the images that are made from HTML pages in this folder:
#   og.html   -> assets/img/og.png         the share image, 1200 x 630
#   icon.html -> apple-touch-icon.png      the home screen icon, 180 x 180
# Run it from PowerShell after changing either page:  .\scripts\og\render.ps1
# Edge needs its own profile folder, otherwise it hands the job to an
# Edge window that is already open and never writes the file.

$ErrorActionPreference = 'Stop'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$profileDir = Join-Path $env:TEMP 'og-render-edge'

$edge = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $edge) { throw 'Microsoft Edge was not found.' }

function Render-Page($name, $out, $size) {
  $page = 'file:///' + ((Join-Path $PSScriptRoot $name) -replace '\\', '/' -replace ' ', '%20')
  if (Test-Path $out) { Remove-Item $out }
  # Edge prints harmless warnings on stderr, so they go to a log file instead
  # of being treated as errors by PowerShell.
  # og.html draws the portrait with the site's own modules, which need access to
  # local files, and reduced motion makes it a finished drawing from the start.
  $edgeArgs = @('--headless=new', '--disable-gpu', '--hide-scrollbars',
    '--allow-file-access-from-files', '--force-prefers-reduced-motion', "--user-data-dir=`"$profileDir`"",
    "--window-size=$size", '--virtual-time-budget=3000', "--screenshot=`"$out`"", $page)
  Start-Process -FilePath $edge -ArgumentList $edgeArgs -Wait -WindowStyle Hidden `
    -RedirectStandardError (Join-Path $env:TEMP 'og-render-edge.log')

  for ($i = 0; $i -lt 20 -and -not (Test-Path $out); $i++) { Start-Sleep -Milliseconds 250 }
  if (-not (Test-Path $out)) { throw "Edge did not write $out" }
  Write-Output "Wrote $out"
}

$og = Join-Path $root 'assets\img\og.png'
Render-Page 'og.html' $og '1200,630'
Render-Page 'icon.html' (Join-Path $root 'apple-touch-icon.png') '180,180'

# Edge writes a full-colour PNG of about 200 KB. The design has few colours,
# so a 128-colour palette looks the same at about 80 KB. This step needs
# Python with Pillow and is skipped without it.
$python = Get-Command python -ErrorAction SilentlyContinue
if ($python) {
  & $python.Source -I -c "import sys; from PIL import Image; im = Image.open(sys.argv[1]).convert('RGB'); im.quantize(colors=128, method=Image.Quantize.MEDIANCUT).save(sys.argv[1], optimize=True)" $og
  if ($LASTEXITCODE -eq 0) { Write-Output "Compressed $og" } else { Write-Output 'Pillow not available, og.png left uncompressed' }
}
