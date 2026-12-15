// Fecha WAR-Servidor.exe que ficou aberto em pastas de build/teste (travam o arquivo e deixam processo órfão).
import {execFileSync} from 'node:child_process';
import os from 'node:os';

// dirs: pastas cujo WAR-Servidor.exe deve ser fechado (ex.: dist e a pasta temporária do sistema)
export function killServersIn(dirs) {
  if (process.platform !== 'win32') return 0;
  const starts = dirs.map((d) => String(d).replace(/\//g, '\\').replace(/'/g, "''"));
  const script = `$n=0; Get-CimInstance Win32_Process -Filter "Name='WAR-Servidor.exe'" | Where-Object { $p=$_.ExecutablePath; $p -and (@(${starts.map((s) => `'${s}'`).join(',')}) | Where-Object { $p.StartsWith($_, [StringComparison]::OrdinalIgnoreCase) }) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue; $n++ }; $n`;
  try {
    return +execFileSync('powershell', ['-NoProfile', '-Command', script], {encoding: 'utf8'}).trim() || 0;
  } catch {
    return 0;
  }
}
export const stale = (dist) => killServersIn([dist, os.tmpdir()]);
