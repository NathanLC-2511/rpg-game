import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../../../..');

export interface ServerConfig {
  port: number;
  host: string;
  authMode: 'local' | 'credentials';
  dataDir: string;
  dbPath: string;
  uploadDir: string;
  publicBaseUrl: string;
  masterHeartbeatTimeoutMs: number;
  webDistDir: string;
}

export function detectLocalLanIp(): string {
  const interfaces = os.networkInterfaces();
  for (const entries of Object.values(interfaces)) {
    if (!entries) continue;
    for (const iface of entries) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

export function loadConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  const port = Number(process.env.PORT || 3000);
  const host = process.env.HOST || '0.0.0.0';
  const authMode = process.env.AUTH_MODE === 'credentials' ? 'credentials' : 'local';
  const dataDir = path.resolve(repoRoot, process.env.DATA_DIR || './data');
  const uploadDir = path.resolve(repoRoot, process.env.UPLOAD_DIR || path.join(dataDir, 'uploads'));
  const dbPath = path.join(dataDir, 'rpg-game.db');
  const detectedHost = detectLocalLanIp();
  const publicBaseUrl = (process.env.PUBLIC_BASE_URL || `http://${detectedHost}:${port}`).replace(/\/$/, '');
  const masterHeartbeatTimeoutMs = Number(process.env.MASTER_HEARTBEAT_TIMEOUT_MS || 10000);
  const webDistDir = path.resolve(repoRoot, 'apps/web/dist');

  return {
    port,
    host,
    authMode,
    dataDir,
    dbPath,
    uploadDir,
    publicBaseUrl,
    masterHeartbeatTimeoutMs,
    webDistDir,
    ...overrides
  };
}
