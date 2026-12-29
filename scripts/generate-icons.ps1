Add-Type -AssemblyName System.Drawing

function New-RoundedRectPath {
  param(
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius
  )

  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $diameter = $Radius * 2
  if ($Radius -le 0) {
    $path.AddRectangle((New-Object System.Drawing.RectangleF($X, $Y, $Width, $Height)))
    return $path
  }

  $path.AddArc($X, $Y, $diameter, $diameter, 180, 90)
  $path.AddArc($X + $Width - $diameter, $Y, $diameter, $diameter, 270, 90)
  $path.AddArc($X + $Width - $diameter, $Y + $Height - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc($X, $Y + $Height - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function Fill-RoundedRect {
  param(
    [System.Drawing.Graphics]$Graphics,
    [float]$X,
    [float]$Y,
    [float]$Width,
    [float]$Height,
    [float]$Radius,
    [string]$ColorHex
  )

  $path = New-RoundedRectPath -X $X -Y $Y -Width $Width -Height $Height -Radius $Radius
  $brush = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml($ColorHex))
  $Graphics.FillPath($brush, $path)
  $brush.Dispose()
  $path.Dispose()
}

function New-AppIcon {
  param(
    [int]$Size,
    [string]$OutFile,
    [bool]$Rounded = $true
  )

  $bitmap = New-Object System.Drawing.Bitmap($Size, $Size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.Clear([System.Drawing.Color]::Transparent)

  $scale = $Size / 512.0

  if ($Rounded) {
    Fill-RoundedRect -Graphics $graphics -X 0 -Y 0 -Width $Size -Height $Size -Radius (124 * $scale) -ColorHex '#1F2D35'
  } else {
    $background = New-Object System.Drawing.SolidBrush([System.Drawing.ColorTranslator]::FromHtml('#1F2D35'))
    $graphics.FillRectangle($background, 0, 0, $Size, $Size)
    $background.Dispose()
  }

  # Аркуш кошторису
  Fill-RoundedRect -Graphics $graphics -X (147.2 * $scale) -Y (96 * $scale) -Width (217.6 * $scale) -Height (320 * $scale) -Radius (41 * $scale) -ColorHex '#FFFDF9'
  # Акцентна лінія зверху
  Fill-RoundedRect -Graphics $graphics -X (192 * $scale) -Y (160 * $scale) -Width (128 * $scale) -Height (25.6 * $scale) -Radius (12.8 * $scale) -ColorHex '#E4A13A'
  # Рядки тексту
  Fill-RoundedRect -Graphics $graphics -X (192 * $scale) -Y (217.6 * $scale) -Width (89.6 * $scale) -Height (25.6 * $scale) -Radius (12.8 * $scale) -ColorHex '#C8D0D4'
  Fill-RoundedRect -Graphics $graphics -X (192 * $scale) -Y (268.8 * $scale) -Width (128 * $scale) -Height (25.6 * $scale) -Radius (12.8 * $scale) -ColorHex '#C8D0D4'
  # Підсумкова сума
  Fill-RoundedRect -Graphics $graphics -X (192 * $scale) -Y (332.8 * $scale) -Width (128 * $scale) -Height (44.8 * $scale) -Radius (17.9 * $scale) -ColorHex '#E4A13A'

  $graphics.Dispose()
  $bitmap.Save($OutFile, [System.Drawing.Imaging.ImageFormat]::Png)
  $bitmap.Dispose()
}

$root = Split-Path -Parent $PSScriptRoot
$publicDir = Join-Path $root 'public'
$iconsDir = Join-Path $publicDir 'icons'
New-Item -ItemType Directory -Force -Path $iconsDir | Out-Null

New-AppIcon -Size 512 -OutFile (Join-Path $iconsDir 'icon-512.png') -Rounded $true
New-AppIcon -Size 192 -OutFile (Join-Path $iconsDir 'icon-192.png') -Rounded $true
New-AppIcon -Size 512 -OutFile (Join-Path $iconsDir 'icon-maskable-512.png') -Rounded $false
New-AppIcon -Size 180 -OutFile (Join-Path $publicDir 'apple-touch-icon.png') -Rounded $false

Write-Host 'Іконки згенеровано.'
