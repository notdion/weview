import localtunnel from "localtunnel";

interface TunnelOptions {
  port: number;
  subdomain?: string;
}

export interface TunnelInstance {
  url: string;
  close: () => void;
  on: (event: string, callback: (...args: unknown[]) => void) => void;
}

export async function startTunnel(
  options: TunnelOptions
): Promise<TunnelInstance> {
  const tunnel = await localtunnel({
    port: options.port,
    subdomain: options.subdomain,
  });

  return {
    url: tunnel.url,
    close: () => tunnel.close(),
    on: (event: string, callback: (...args: unknown[]) => void) => {
      tunnel.on(event, callback);
    },
  };
}
