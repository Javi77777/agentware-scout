/**
 * Config + kill switch.
 *
 * The kill switch is checked (a) once before any work, and (b) before
 * every candidate and every network call, so creating a KILL file (or
 * setting SCOUT_KILL=1) stops a running loop mid-flight.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface ScoutConfig {
  killByEnv: boolean;
  maxCandidates: number;
  rpcTimeoutMs: number;
  geminiKey: string;
  groqKey: string;
  rootDir: string;
}

/** Minimal .env parser (no dependency). Never logs values. */
export function loadDotEnv(rootDir: string): void {
  const p = join(rootDir, '.env');
  if (!existsSync(p)) return;
  for (const line of readFileSync(p, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const k = t.slice(0, eq).trim();
    const v = t.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!(k in process.env)) process.env[k] = v;
  }
}

export function loadConfig(rootDir: string): ScoutConfig {
  loadDotEnv(rootDir);
  return {
    killByEnv: process.env.SCOUT_KILL === '1',
    maxCandidates: Number(process.env.SCOUT_MAX_CANDIDATES ?? '10') || 10,
    rpcTimeoutMs: Number(process.env.SCOUT_RPC_TIMEOUT_MS ?? '10000') || 10000,
    geminiKey: process.env.GEMINI_API_KEY ?? '',
    groqKey: process.env.GROQ_API_KEY ?? '',
    rootDir,
  };
}

/** Live check: re-reads the KILL file on every call so a mid-run kill works. */
export function killSwitchActive(cfg: ScoutConfig): string | null {
  if (cfg.killByEnv) return 'SCOUT_KILL=1';
  if (existsSync(join(cfg.rootDir, 'KILL'))) return 'KILL file present in repo root';
  return null;
}
