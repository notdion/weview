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

export function getEnvironment(): "development" | "production" {
  return (
    (process.env.PEERREVIEW_ENV as "development" | "production") ||
    (process.env.NODE_ENV === "production" ? "production" : "development")
  );
}

export const CLI_VERSION = "1.0.0";

export async function checkForUpdates(): Promise<{
  updateAvailable: boolean;
  latestVersion?: string;
  updateUrl?: string;
}> {
  try {
    const apiBase = getApiBase();
    const response = await fetch(`${apiBase}/api/version`);

    if (!response.ok) return { updateAvailable: false };

    const data = await response.json();
    const minVersion = data.minCliVersion;

    if (compareVersions(CLI_VERSION, minVersion) < 0) {
      return {
        updateAvailable: true,
        latestVersion: data.version,
        updateUrl: data.updateUrl,
      };
    }

    return { updateAvailable: false };
  } catch {
    return { updateAvailable: false };
  }
}

function compareVersions(a: string, b: string): number {
  const aParts = a.split(".").map(Number);
  const bParts = b.split(".").map(Number);

  for (let i = 0; i < 3; i++) {
    const aVal = aParts[i] || 0;
    const bVal = bParts[i] || 0;
    if (aVal < bVal) return -1;
    if (aVal > bVal) return 1;
  }

  return 0;
}
