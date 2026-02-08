import { readFileSync, writeFileSync, existsSync, mkdirSync } from "fs";
import { homedir } from "os";
import { join } from "path";

const CONFIG_DIR = join(homedir(), ".peerreview");
const CONFIG_FILE = join(CONFIG_DIR, "config.json");

export interface Config {
  token?: string;
  apiBase?: string;
  supabaseUrl?: string;
  supabaseKey?: string;
}

export function getConfig(): Config {
  if (!existsSync(CONFIG_FILE)) {
    return {};
  }

  try {
    const raw = readFileSync(CONFIG_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

export function saveConfig(config: Partial<Config>): void {
  if (!existsSync(CONFIG_DIR)) {
    mkdirSync(CONFIG_DIR, { recursive: true });
  }

  const existing = getConfig();
  const merged = { ...existing, ...config };
  writeFileSync(CONFIG_FILE, JSON.stringify(merged, null, 2));
}

export function getApiBase(): string {
  const config = getConfig();
  return (
    config.apiBase ||
    process.env.PEERREVIEW_API_BASE ||
    "http://localhost:3000"
  );
}

export function getToken(): string | null {
  const config = getConfig();
  return config.token || process.env.PEERREVIEW_TOKEN || null;
}
