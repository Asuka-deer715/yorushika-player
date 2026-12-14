$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$compiler = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path -LiteralPath $compiler)) { throw '未找到 Windows 自带的 .NET Framework 编译器' }
$outputDir = Join-Path $projectRoot 'release'
New-Item -ItemType Directory -Force -Path $outputDir | Out-Null
$output = Join-Path $outputDir 'Yorushika-Install-Diagnostics.exe'
& $compiler /nologo /target:winexe /codepage:65001 /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "/out:$output" (Join-Path $PSScriptRoot 'installer-diagnostics.cs')
if ($LASTEXITCODE -ne 0) { throw '诊断工具编译失败' }
Write-Output $output
