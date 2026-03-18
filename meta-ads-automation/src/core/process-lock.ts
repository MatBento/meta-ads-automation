import fs from 'fs';
import path from 'path';
import lockfile from 'proper-lockfile';

const LOCK_DIR = path.resolve('data');

/**
 * Previne execucao concorrente de scripts (daily, weekly, deploy).
 * Usa file locks para garantir que apenas uma instancia roda por vez.
 */
export async function acquireLock(scriptName: string): Promise<() => Promise<void>> {
  if (!fs.existsSync(LOCK_DIR)) fs.mkdirSync(LOCK_DIR, { recursive: true });

  const lockPath = path.join(LOCK_DIR, `${scriptName}.lock`);

  // Criar arquivo de lock se nao existir
  if (!fs.existsSync(lockPath)) {
    fs.writeFileSync(lockPath, '', 'utf-8');
  }

  try {
    const release = await lockfile.lock(lockPath, {
      stale: 10 * 60 * 1000, // Lock considerado stale apos 10 min
      retries: 0, // Nao tentar novamente, falhar imediatamente
    });

    // Escrever PID e timestamp no arquivo de lock
    fs.writeFileSync(lockPath, JSON.stringify({
      pid: process.pid,
      script: scriptName,
      startedAt: new Date().toISOString(),
    }));

    return release;
  } catch (error) {
    // Ler info do lock atual
    let lockInfo = '';
    try {
      lockInfo = fs.readFileSync(lockPath, 'utf-8');
    } catch { /* ignore */ }

    throw new Error(
      `[Lock] Script "${scriptName}" ja esta em execucao.\n` +
      `Lock info: ${lockInfo}\n` +
      `Se o processo anterior travou, aguarde 10 minutos ou delete ${lockPath}`
    );
  }
}
