param(
  [Parameter(Mandatory=$true)][string]$Installer,
  [string]$PreviousInstaller,
  [switch]$IsolatedMachine
)
$ErrorActionPreference = 'Stop'
if (-not $IsolatedMachine) { throw '请仅在无现有播放器安装的隔离 Windows 测试账户运行，并传入 -IsolatedMachine' }
$installerPath = (Resolve-Path -LiteralPath $Installer).Path
if (-not (Test-Path -LiteralPath $installerPath -PathType Leaf)) { throw '安装包不存在' }
$registryKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{6D2BFE84-6E27-45D3-B6BC-BC831DC72443}_is1'
$machineKeys = @('HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{6D2BFE84-6E27-45D3-B6BC-BC831DC72443}_is1','HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\{6D2BFE84-6E27-45D3-B6BC-BC831DC72443}_is1')
if ((Test-Path $registryKey) -or ($machineKeys | Where-Object { Test-Path $_ })) { throw '检测到现有安装，停止测试以保护用户数据' }
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$base = Join-Path $repoRoot '.runtime'
New-Item -ItemType Directory -Force -Path $base | Out-Null
$caseRoot = Join-Path $base ('installer-release-check-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $caseRoot | Out-Null
$caseRoot = (Resolve-Path -LiteralPath $caseRoot).Path
if (-not $caseRoot.StartsWith((Resolve-Path -LiteralPath $base).Path + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) { throw '测试目录不在工作区内' }
$target = Join-Path $caseRoot 'app'
$temp = Join-Path $caseRoot 'temp'
New-Item -ItemType Directory -Path $temp | Out-Null
$previousTemp = $env:TEMP; $previousTmp = $env:TMP
$env:TEMP = $env:TMP = $temp
$user = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$denySet = $false
$parentDenySet = $false
$dll = Join-Path $target 'd3dcompiler_47.dll'
function Install-Case([string]$name, [string]$executable = $installerPath) {
  $log = Join-Path $caseRoot ($name + '.log')
  $arguments = @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/NOICONS','/NOCLOSEAPPLICATIONS',"/DIR=`"$target`"","/LOG=`"$log`"")
  $process = Start-Process -FilePath $executable -ArgumentList $arguments -WindowStyle Hidden -Wait -PassThru
  return @{ ExitCode = $process.ExitCode; Log = $log }
}
try {
  # 首次安装和覆盖安装使用真实发行包；用户数据在安装目录之外。
  $data = Join-Path $caseRoot 'user-data'; New-Item -ItemType Directory -Path $data | Out-Null
  $marker = Join-Path $data 'keep.txt'; [IO.File]::WriteAllText($marker, 'keep-user-data')
  $first = Install-Case 'fresh'; if ($first.ExitCode -ne 0) { throw '首次安装失败，请查看 fresh.log' }
  $second = Install-Case 'upgrade'; if ($second.ExitCode -ne 0) { throw '覆盖安装失败，请查看 upgrade.log' }
  if ([IO.File]::ReadAllText($marker) -ne 'keep-user-data') { throw '测试用户数据被修改' }
  if (-not (Test-Path -LiteralPath (Join-Path $target 'Yorushika.exe') -PathType Leaf)) { throw '安装后缺少主程序' }
  if (-not (Test-Path -LiteralPath $dll -PathType Leaf)) { throw '安装包缺少 d3dcompiler_47.dll' }
  # 独占模拟文件占用；不得让安装器关闭任何真实进程。
  $handle = [IO.File]::Open($dll, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::Read)
  try { $locked = Install-Case 'locked' } finally { $handle.Dispose() }
  if ($locked.ExitCode -eq 0) { throw '文件占用场景意外成功，请检查测试' }
  # NTFS 允许通过父目录 DELETE_CHILD 删除被单独拒绝 DELETE 的文件。
  # 同时阻止测试 DLL 的直接写入、重命名/删除以及父目录的删除子项权限。
  # 仅修改本次隔离安装目录，且在 finally 中恢复。
  & icacls.exe $dll /deny "${user}:(WD,AD,WEA,WA,DE)" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw '无法构造受限文件权限场景' }; $denySet = $true
  & icacls.exe $target /deny "${user}:(DC)" | Out-Null
  if ($LASTEXITCODE -ne 0) { throw '无法构造受限目录权限场景' }; $parentDenySet = $true
  $writeDenied = $false
  try {
    $probe = [IO.File]::Open($dll, [IO.FileMode]::Open, [IO.FileAccess]::Write, [IO.FileShare]::ReadWrite)
    $probe.Dispose()
  } catch [System.UnauthorizedAccessException] { $writeDenied = $true }
  if (-not $writeDenied) { throw 'ACL 预检未拒绝写入，不能验证权限异常' }
  $denied = Install-Case 'denied'
  if ($denied.ExitCode -eq 0) { throw '权限受限场景意外成功，请检查测试' }
  $logText = Get-Content -LiteralPath $denied.Log -Raw
  if ($logText -notmatch '(?i)(错误代码\s*5|error code\s*5|\(5\))') { throw '权限测试未观察到拒绝访问（代码 5），请查看 denied.log' }
  & icacls.exe $target /remove:d $user | Out-Null
  if ($LASTEXITCODE -ne 0) { throw '无法恢复测试目录权限' }; $parentDenySet = $false
  & icacls.exe $dll /remove:d $user | Out-Null
  if ($LASTEXITCODE -ne 0) { throw '无法恢复测试文件权限' }; $denySet = $false
  if ($PreviousInstaller) {
    $oldPath = (Resolve-Path -LiteralPath $PreviousInstaller).Path
    $location = (Get-ItemProperty $registryKey).InstallLocation
    if (-not $location -or [IO.Path]::GetFullPath($location).TrimEnd('\') -ne [IO.Path]::GetFullPath($target).TrimEnd('\')) { throw '卸载记录不属于测试目录' }
    $uninstall = Start-Process -FilePath (Join-Path $target 'unins000.exe') -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART' -WindowStyle Hidden -Wait -PassThru
    if ($uninstall.ExitCode -ne 0) { throw '清理首次安装测试失败' }
    $old = Install-Case 'previous-version' $oldPath
    if ($old.ExitCode -ne 0) { throw '旧版本安装失败，请查看 previous-version.log' }
    $upgrade = Install-Case 'version-upgrade'
    if ($upgrade.ExitCode -ne 0) { throw '跨版本覆盖升级失败，请查看 version-upgrade.log' }
    if ([IO.File]::ReadAllText($marker) -ne 'keep-user-data') { throw '跨版本升级更改了测试用户数据' }
  }
  Write-Output "yes: 首次、覆盖、占用、权限拒绝；日志目录 $caseRoot"
} finally {
  if ($parentDenySet -and (Test-Path -LiteralPath $target)) { & icacls.exe $target /remove:d $user | Out-Null }
  if ($denySet -and (Test-Path -LiteralPath $dll)) { & icacls.exe $dll /remove:d $user | Out-Null }
  # 只有确认卸载记录指向本次隔离目录才执行测试卸载。
  if (Test-Path $registryKey) {
    $location = (Get-ItemProperty $registryKey).InstallLocation
    if ($location -and [IO.Path]::GetFullPath($location).TrimEnd('\') -eq [IO.Path]::GetFullPath($target).TrimEnd('\')) {
      $uninstaller = Join-Path $target 'unins000.exe'
      if (Test-Path -LiteralPath $uninstaller) { $result = Start-Process -FilePath $uninstaller -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART' -WindowStyle Hidden -Wait -PassThru; if ($result.ExitCode -ne 0) { Write-Warning '测试卸载失败，请检查隔离目录' } }
    }
  }
  $env:TEMP = $previousTemp; $env:TMP = $previousTmp
}
if (Test-Path -LiteralPath $registryKey) { throw '测试卸载未清除本次注册记录' }
if (Test-Path -LiteralPath (Join-Path $target 'Yorushika.exe')) { throw '测试卸载未清除主程序' }
if ([IO.File]::ReadAllText($marker) -ne 'keep-user-data') { throw '测试卸载更改了测试用户数据' }
