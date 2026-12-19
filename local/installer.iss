; Instalador do WAR (Inno Setup). Compile com:  npm run installer   (ou npm run release)
#ifndef Versao
  #define Versao "1.0.0"
#endif
#ifndef Dist
  #define Dist "dist"
#endif
[Setup]
AppId={{6F1B7C2E-4D0A-4B8B-9E55-5A1E0C0DE001}
AppName=WAR - Servidor local
AppVersion={#Versao}
AppPublisher=WAR
DefaultDirName={autopf}\WAR
DefaultGroupName=WAR
DisableProgramGroupPage=yes
PrivilegesRequired=admin
PrivilegesRequiredOverridesAllowed=commandline
OutputDir={#Dist}
OutputBaseFilename=WAR-Instalador
Compression=lzma2/max
SolidCompression=yes
WizardStyle=modern
SetupIconFile=assets\war.ico
UninstallDisplayIcon={app}\WAR-Servidor.exe
ArchitecturesInstallIn64BitMode=x64compatible
ShowLanguageDialog=no
LanguageDetectionMethod=none

[Languages]
Name: "pt"; MessagesFile: "compiler:Languages\BrazilianPortuguese.isl"

[Tasks]
Name: "desktop"; Description: "Criar atalho na área de trabalho"; Flags: checkedonce
Name: "radmin"; Description: "Instalar o Radmin VPN (necessário para jogar com amigos fora da sua rede)"; Check: NeedRadmin; Flags: checkedonce
Name: "firewall"; Description: "Liberar o WAR no Firewall do Windows (evita o aviso na primeira vez)"; Check: IsAdminInstallMode; Flags: checkedonce

[Files]
Source: "{#Dist}\WAR-Servidor.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "LEIA-ME.txt"; DestDir: "{app}"; Flags: ignoreversion isreadme

[Dirs]
Name: "{app}"; Permissions: users-modify

[Icons]
Name: "{autoprograms}\WAR\WAR - Servidor"; Filename: "{app}\WAR-Servidor.exe"; WorkingDir: "{app}"
Name: "{autoprograms}\WAR\Como jogar (LEIA-ME)"; Filename: "{app}\LEIA-ME.txt"
Name: "{autoprograms}\WAR\Desinstalar"; Filename: "{uninstallexe}"
Name: "{autodesktop}\WAR - Servidor"; Filename: "{app}\WAR-Servidor.exe"; WorkingDir: "{app}"; Tasks: desktop

[Run]
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""WAR Servidor"""; Flags: runhidden; Tasks: firewall
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall add rule name=""WAR Servidor"" dir=in action=allow program=""{app}\WAR-Servidor.exe"" enable=yes profile=any"; Flags: runhidden; StatusMsg: "Liberando no Firewall..."; Tasks: firewall
Filename: "{app}\WAR-Servidor.exe"; Description: "Abrir o WAR agora (você liga o servidor na tela inicial)"; Flags: nowait postinstall skipifsilent; WorkingDir: "{app}"

[UninstallRun]
Filename: "{sys}\netsh.exe"; Parameters: "advfirewall firewall delete rule name=""WAR Servidor"""; Flags: runhidden; RunOnceId: "DelFw"

[Code]
function RadminPath(): String;
begin
  if FileExists(ExpandConstant('{commonpf32}\Radmin VPN\RvRvpnGui.exe')) then Result := ExpandConstant('{commonpf32}\Radmin VPN\RvRvpnGui.exe')
  else if FileExists(ExpandConstant('{commonpf}\Radmin VPN\RvRvpnGui.exe')) then Result := ExpandConstant('{commonpf}\Radmin VPN\RvRvpnGui.exe')
  else Result := '';
end;

function NeedRadmin(): Boolean;
begin
  Result := RadminPath() = '';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Code: Integer;
  Ok: Boolean;
begin
  if (CurStep = ssPostInstall) and WizardIsTaskSelected('radmin') then
  begin
    WizardForm.StatusLabel.Caption := 'Instalando o Radmin VPN (pode levar um minuto)...';
    Ok := Exec(ExpandConstant('{sys}\cmd.exe'),
      '/C winget install --id Famatech.RadminVPN -e --silent --accept-package-agreements --accept-source-agreements',
      '', SW_HIDE, ewWaitUntilTerminated, Code) and (Code = 0);
    if (not Ok) and (RadminPath() = '') then
    begin
      MsgBox('Não foi possível instalar o Radmin VPN automaticamente.' + #13#10 +
             'O site oficial será aberto: baixe e instale por lá (é gratuito).', mbInformation, MB_OK);
      ShellExec('open', 'https://www.radmin-vpn.com/br/', '', '', SW_SHOW, ewNoWait, Code);
    end;
  end;
end;
