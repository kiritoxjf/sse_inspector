$ErrorActionPreference = "Stop"

$appDirectory = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot ".."))
$extensionDirectory = Join-Path $appDirectory "extension"
$releaseDirectory = Join-Path $appDirectory "release"
$manifestPath = Join-Path $extensionDirectory "manifest.json"

if (-not (Test-Path -LiteralPath $manifestPath)) {
  throw "Extension manifest was not found: $manifestPath"
}

& (Join-Path $PSScriptRoot "generate-icons.ps1")

$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$packageName = "SSE-Inspector-$($manifest.version)-edge.zip"
$packagePath = Join-Path $releaseDirectory $packageName
[System.IO.Directory]::CreateDirectory($releaseDirectory) | Out-Null

if (Test-Path -LiteralPath $packagePath) {
  Remove-Item -LiteralPath $packagePath -Force
}

Compress-Archive -Path (Join-Path $extensionDirectory "*") -DestinationPath $packagePath -CompressionLevel Optimal
Write-Output $packagePath
