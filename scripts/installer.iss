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
; 启用安装器日志，仅在安装中途失败时由本机安装器按白名单提取错误码用于诊断反馈。
SetupLogging=yes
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
var
  InstallStarted: Boolean;
  InstallSucceeded: Boolean;
  LastStage: String;

function DefaultInstallDirectory(Param: String): String;
begin
  if DirExists('G:\') then
    Result := 'G:\Yorushika Player'
  else
    Result := ExpandConstant('{localappdata}\Programs\Yorushika Player');
end;

{ 对 UTF-8 / ASCII 字符串进行 URL 编码，避免特殊字符破坏 GitHub Issue 预填链接。 }
function UrlEncodeUtf8(const Text: String): String;
var
  Bytes: AnsiString;
  I: Integer;
  B: Byte;
begin
  Bytes := Utf8Encode(Text);
  Result := '';
  for I := 1 to Length(Bytes) do
  begin
    B := Ord(Bytes[I]);
    if ((B >= Ord('A')) and (B <= Ord('Z'))) or
       ((B >= Ord('a')) and (B <= Ord('z'))) or
       ((B >= Ord('0')) and (B <= Ord('9'))) or
       (B = Ord('-')) or (B = Ord('_')) or (B = Ord('.')) or (B = Ord('~')) then
      Result := Result + Chr(B)
    else
      Result := Result + '%' + Format('%.2X', [B]);
  end;
end;

{ 从注册表读取真实 Windows 版本与 Build 号，不含用户名或路径。 }
function ReadWindowsVersionLabel(): String;
var
  BuildStr, DisplayVer, Family: String;
  UbrVal: Cardinal;
  BuildNum: Integer;
begin
  Result := GetWindowsVersionString;
  if RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\Windows NT\CurrentVersion', 'CurrentBuildNumber', BuildStr) then
  begin
    BuildNum := StrToIntDef(Trim(BuildStr), 0);
    if BuildNum >= 22000 then
      Family := 'Windows 11'
    else if BuildNum >= 10240 then
      Family := 'Windows 10'
    else
      Family := 'Windows';
    DisplayVer := '';
    RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\Windows NT\CurrentVersion', 'DisplayVersion', DisplayVer);
    if RegQueryDWordValue(HKLM, 'SOFTWARE\Microsoft\Windows NT\CurrentVersion', 'UBR', UbrVal) then
      BuildStr := Trim(BuildStr) + '.' + IntToStr(UbrVal);
    if DisplayVer <> '' then
      Result := Family + ' ' + DisplayVer + ' (Build ' + BuildStr + ')'
    else
      Result := Family + ' (Build ' + BuildStr + ')';
  end;
end;

{ 从一行安装日志中提取数字错误码（例如“错误代码 5”“error code 5”“(32)”），仅返回纯数字。 }
function ExtractErrorCodeFromLine(const Line: String): String;
var
  LowerLine, Digits: String;
  P, I: Integer;
  Ch: Char;
begin
  Result := '';
  LowerLine := Lowercase(Line);
  P := Pos('error code', LowerLine);
  if P = 0 then P := Pos('错误代码', Line);
  if P = 0 then P := Pos('code ', LowerLine);
  if P = 0 then P := Pos('(', Line);
  if P = 0 then Exit;
  Digits := '';
  for I := P to Length(Line) do
  begin
    Ch := Line[I];
    if (Ch >= '0') and (Ch <= '9') then
      Digits := Digits + Ch
    else if Digits <> '' then
      Break;
  end;
  if (Length(Digits) >= 1) and (Length(Digits) <= 6) then
    Result := Digits;
end;

{ 仅按白名单提取操作名与 Windows 错误码，绝不读取或透传文件路径、用户名等隐私信息。
  只有日志中确实存在安装报错时，才将 HasError 置为 True，避免用户主动取消时误弹窗。 }
function SummarizeInstallLog(var HasError: Boolean): String;
var
  LogPath, Line, LowerLine, Op, Code, Entry: String;
  Lines: TArrayOfString;
  I: Integer;
begin
  Result := '';
  HasError := False;
  LogPath := ExpandConstant('{log}');
  if (LogPath = '') or (not FileExists(LogPath)) then Exit;
  if not LoadStringsFromFile(LogPath, Lines) then Exit;
  for I := 0 to GetArrayLength(Lines) - 1 do
  begin
    Line := Lines[I];
    LowerLine := Lowercase(Line);
    Op := '';
    if Pos('movefileex', LowerLine) > 0 then Op := 'MoveFileEx'
    else if Pos('movefile', LowerLine) > 0 then Op := 'MoveFile'
    else if Pos('deletefile', LowerLine) > 0 then Op := 'DeleteFile'
    else if Pos('createfile', LowerLine) > 0 then Op := 'CreateFile'
    else if Pos('renamefile', LowerLine) > 0 then Op := 'RenameFile';
    if Op <> '' then
    begin
      Code := ExtractErrorCodeFromLine(Line);
      if Code <> '' then
      begin
        HasError := True;
        Entry := '- ' + Op + ' / Windows error ' + Code;
        if Pos(Entry, Result) = 0 then
          Result := Result + Entry + #13#10;
      end;
    end
    else if (Pos('error code', LowerLine) > 0) or (Pos('错误代码', Line) > 0) or (Pos('exception message:', LowerLine) > 0) then
    begin
      HasError := True;
      Code := ExtractErrorCodeFromLine(Line);
      if Code <> '' then
        Entry := '- Installer / Windows error ' + Code
      else
        Entry := '- Installer reported an exception at ' + LastStage;
      if Pos(Entry, Result) = 0 then
        Result := Result + Entry + #13#10;
    end;
  end;
end;

procedure InitializeWizard();
begin
  InstallStarted := False;
  InstallSucceeded := False;
  LastStage := 'wizard';
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if CurStep = ssInstall then
  begin
    InstallStarted := True;
    LastStage := 'ssInstall';
  end
  else if CurStep = ssPostInstall then
  begin
    InstallSucceeded := True;
    LastStage := 'ssPostInstall';
  end;
end;

procedure DeinitializeSetup();
var
  Summary, Body, IssueUrl: String;
  HasError: Boolean;
  ErrorCode: Integer;
begin
  { 仅在非静默安装、已开始安装、未正常完成且日志中确实记录到报错时触发，用户主动取消不打扰。 }
  if InstallStarted and (not InstallSucceeded) and (not WizardSilent) then
  begin
    Summary := SummarizeInstallLog(HasError);
    if not HasError then Exit;
    if MsgBox(
      '安装过程未能正常完成。安装器已自动收集脱敏诊断信息（仅含系统版本、安装器版本、失败阶段和错误码，不包含个人路径或文件）。' + #13#10 + #13#10 +
      '是否立即在浏览器中打开 GitHub Issue 预填页面反馈此问题？（你可以先核对内容再自行决定是否提交）',
      mbError, MB_YESNO) = IDYES then
    begin
      Body :=
        '## 安装问题描述' + #13#10 +
        '请补充你当时的操作或系统提示：' + #13#10 + #13#10 +
        '## 安装器自动生成的脱敏诊断（不含本地路径或个人数据）' + #13#10 +
        '- 安装包版本：{#AppVersion} ({#BuildLabel})' + #13#10 +
        '- 系统版本：' + ReadWindowsVersionLabel() + #13#10 +
        '- 中断阶段：' + LastStage + #13#10 +
        '### 检测到的错误码' + #13#10 +
        Summary;
      IssueUrl :=
        'https://github.com/Asuka-deer715/yorushika-player/issues/new?labels=bug&title=' +
        UrlEncodeUtf8('[安装问题] v{#AppVersion} 安装失败自动诊断') +
        '&body=' +
        UrlEncodeUtf8(Body);
      ShellExec('open', IssueUrl, '', '', SW_SHOWNORMAL, ewNoWait, ErrorCode);
    end;
  end;
end;
