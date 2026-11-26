#define AppVersion "0.1.3"
[Setup]
AppId={{6D2BFE84-6E27-45D3-B6BC-BC831DC72443}
AppName=Yorushika Player
AppVersion={#AppVersion}
DefaultDirName=G:\Yorushika Player
DefaultGroupName=Yorushika Player
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
DisableDirPage=no
OutputDir=..\release
OutputBaseFilename=Yorushika-0.1.3-setup-review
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
Source: "..\release\Yorushika-0.1.3-review-clean-20261103-win-x64\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{autoprograms}\Yorushika Player"; Filename: "{app}\Yorushika.exe"
Name: "{autodesktop}\Yorushika Player"; Filename: "{app}\Yorushika.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\Yorushika.exe"; Description: "启动 Yorushika Player"; Flags: nowait postinstall skipifsilent