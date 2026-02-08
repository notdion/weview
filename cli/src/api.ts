import { getApiBase, getToken } from "./config.js";

async function apiFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const apiBase = getApiBase();
  const token = getToken();

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return fetch(`${apiBase}${path}`, {
    ...options,
    headers,
  });
}

export async function createSession(
  projectName: string,
  tunnelUrl?: string
): Promise<{
  session: {
    id: string;
    project_name: string;
    tunnel_url: string;
    status: string;
  };
}> {
  const res = await apiFetch("/api/sessions", {
    method: "POST",
    body: JSON.stringify({
      project_name: projectName,
      tunnel_url: tunnelUrl,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(`Failed to create session: ${err.error || res.statusText}`);
  }

  return res.json();
}

export async function updateSession(
  sessionId: string,
  data: { status?: string; tunnel_url?: string }
): Promise<void> {
  const res = await apiFetch(`/api/sessions/${sessionId}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(`Failed to update session: ${err.error || res.statusText}`);
  }
}
