#ifndef AppVersion
  #define AppVersion "0.1.4"
#endif
#ifndef BuildLabel
  #define BuildLabel "rc.1"
#endif
#define ReleaseName "Yorushika-" + AppVersion + "-" + BuildLabel
[Setup]
AppId={{6D2BFE84-6E27-45D3-B6BC-BC831DC72443}
AppName=Yorushika Player
AppVersion={#AppVersion}
AppVerName=Yorushika Player {#AppVersion} ({#BuildLabel})
DefaultDirName={code:DefaultInstallDirectory}
DefaultGroupName=Yorushika Player
PrivilegesRequired=lowest
; 覆盖安装时启用系统占用检测；不自动重启旧进程，避免和新安装冲突。
CloseApplications=yes
RestartApplications=no
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableDirPage=no
OutputDir=..\release
OutputBaseFilename={#ReleaseName}-setup
SetupIconFile=..\src\desktop\assets\elma.ico
UninstallDisplayIcon={app}\Yorushika.exe
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
[Languages]
Name: "chinesesimp"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"
[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "快捷方式："
[Files]
Source: "..\release\{#ReleaseName}-win-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{autoprograms}\Yorushika Player"; Filename: "{app}\Yorushika.exe"
Name: "{autodesktop}\Yorushika Player"; Filename: "{app}\Yorushika.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\Yorushika.exe"; Description: "启动 Yorushika Player"; Flags: nowait postinstall skipifsilent
[Code]
function DefaultInstallDirectory(Param: String): String;
begin
  if DirExists('G:\') then
    Result := 'G:\Yorushika Player'
  else
    Result := ExpandConstant('{localappdata}\Programs\Yorushika Player');
end;
