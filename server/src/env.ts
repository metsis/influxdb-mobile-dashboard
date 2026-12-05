import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** Load a .env file for local runs. In Docker the variables come from compose's env_file instead. */
export function loadDotEnv(): void {
  const candidates = [process.env.ENV_FILE, '.env', '../.env'].filter(Boolean) as string[];
  for (const c of candidates) {
    const p = resolve(c);
    if (existsSync(p)) {
      process.loadEnvFile(p);
      return;
    }
  }
}
