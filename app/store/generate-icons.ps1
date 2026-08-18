param(
  [string]$ExtensionIconDirectory = "..\extension\icons",
  [string]$StoreAssetDirectory = ".\edge\assets"
)

Add-Type -AssemblyName System.Drawing

function New-RoundedRectanglePath([float]$size, [float]$radius) {
  $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $diameter = $radius * 2
  $path.AddArc(0, 0, $diameter, $diameter, 180, 90)
  $path.AddArc($size - $diameter, 0, $diameter, $diameter, 270, 90)
  $path.AddArc($size - $diameter, $size - $diameter, $diameter, $diameter, 0, 90)
  $path.AddArc(0, $size - $diameter, $diameter, $diameter, 90, 90)
  $path.CloseFigure()
  return $path
}

function New-SseIcon([int]$size, [string]$path) {
  $bitmap = [System.Drawing.Bitmap]::new($size, $size)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $graphics.Clear([System.Drawing.Color]::FromArgb(20, 23, 27))

  $padding = [Math]::Max(1, [int]($size * 0.08))
  $radius = [Math]::Max(2, [int]($size * 0.18))
  $background = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(37, 49, 59))
  $pathShape = New-RoundedRectanglePath ($size - $padding * 2) $radius
  $matrix = [System.Drawing.Drawing2D.Matrix]::new()
  $matrix.Translate($padding, $padding)
  $pathShape.Transform($matrix)
  $graphics.FillPath($background, $pathShape)

  $lineWidth = [Math]::Max(1.5, $size * 0.09)
  $streamPen = [System.Drawing.Pen]::new([System.Drawing.Color]::FromArgb(128, 225, 233), $lineWidth)
  $streamPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $streamPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $center = $size / 2
  $span = $size * 0.23
  $rise = $size * 0.18
  $graphics.DrawLines($streamPen, [System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new($center - $span, $center - $rise),
    [System.Drawing.PointF]::new($center - $span * 1.55, $center),
    [System.Drawing.PointF]::new($center - $span, $center + $rise)
  ))
  $graphics.DrawLines($streamPen, [System.Drawing.PointF[]]@(
    [System.Drawing.PointF]::new($center + $span, $center - $rise),
    [System.Drawing.PointF]::new($center + $span * 1.55, $center),
    [System.Drawing.PointF]::new($center + $span, $center + $rise)
  ))

  $dotBrush = [System.Drawing.SolidBrush]::new([System.Drawing.Color]::FromArgb(240, 191, 122))
  $dotSize = [Math]::Max(2, $size * 0.11)
  foreach ($offset in @(-($dotSize * 1.4), 0, ($dotSize * 1.4))) {
    $graphics.FillEllipse($dotBrush, $center + $offset - $dotSize / 2, $center - $dotSize / 2, $dotSize, $dotSize)
  }

  $directory = [System.IO.Path]::GetDirectoryName($path)
  [System.IO.Directory]::CreateDirectory($directory) | Out-Null
  $bitmap.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)

  $dotBrush.Dispose()
  $streamPen.Dispose()
  $pathShape.Dispose()
  $matrix.Dispose()
  $background.Dispose()
  $graphics.Dispose()
  $bitmap.Dispose()
}

$extensionPath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot $ExtensionIconDirectory))
$storePath = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot $StoreAssetDirectory))

foreach ($size in @(16, 32, 48, 128)) {
  New-SseIcon $size (Join-Path $extensionPath "icon$size.png")
}
New-SseIcon 300 (Join-Path $storePath "edge-store-icon-300.png")
