import express from "express";
import httpProxy from "http-proxy";
import { createServer, IncomingMessage, ServerResponse } from "http";
import { createGunzip, createGzip, gunzipSync, gzipSync } from "zlib";
import type { Socket } from "net";

interface ProxyOptions {
  targetPort: number;
  proxyPort: number;
  sessionId: string;
  apiBase: string;
  supabaseUrl?: string;
  supabaseKey?: string;
}

export function createProxyServer(options: ProxyOptions) {
  const {
    targetPort,
    proxyPort,
    sessionId,
    apiBase,
    supabaseUrl,
    supabaseKey,
  } = options;

  const proxy = httpProxy.createProxyServer({
    target: `http://localhost:${targetPort}`,
    selfHandleResponse: true,
    ws: true,
  });

  // Handle proxy errors
  proxy.on("error", (err, _req, res) => {
    if (res && "writeHead" in res) {
      (res as ServerResponse).writeHead(502, {
        "Content-Type": "text/plain",
      });
      (res as ServerResponse).end(
        `PeerReview Proxy Error: Could not connect to localhost:${targetPort}. Is your dev server running?`
      );
    }
  });

  // Intercept responses to inject the overlay script
  proxy.on("proxyRes", (proxyRes, req, res) => {
    const serverRes = res as ServerResponse;
    const contentType = proxyRes.headers["content-type"] || "";
    const isHtml = contentType.includes("text/html");

    if (!isHtml) {
      // Non-HTML: pipe through unchanged
      const headers = { ...proxyRes.headers };
      serverRes.writeHead(proxyRes.statusCode || 200, headers);
      proxyRes.pipe(serverRes);
      return;
    }

    // HTML: collect body, inject script, send
    const chunks: Buffer[] = [];

    proxyRes.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });

    proxyRes.on("end", () => {
      let body = Buffer.concat(chunks);

      // Handle compressed responses
      const encoding = proxyRes.headers["content-encoding"];
      let wasCompressed = false;

      try {
        if (encoding === "gzip") {
          body = gunzipSync(body);
          wasCompressed = true;
        } else if (encoding === "br") {
          // brotli
          const { brotliDecompressSync } = require("zlib");
          body = brotliDecompressSync(body);
          wasCompressed = true;
        }
      } catch {
        // If decompression fails, try sending as-is
      }

      let html = body.toString("utf-8");

      // Build the script tag with data attributes
      const scriptAttrs = [
        `data-session-id="${sessionId}"`,
        `data-api-base="${apiBase}"`,
      ];

      if (supabaseUrl) scriptAttrs.push(`data-supabase-url="${supabaseUrl}"`);
      if (supabaseKey) scriptAttrs.push(`data-supabase-key="${supabaseKey}"`);

      const scriptTag = `<script src="${apiBase}/sdk/overlay.min.js" ${scriptAttrs.join(
        " "
      )}></script>`;

      // Inject before </body> or at end if no </body>
      if (html.includes("</body>")) {
        html = html.replace("</body>", `${scriptTag}\n</body>`);
      } else if (html.includes("</html>")) {
        html = html.replace("</html>", `${scriptTag}\n</html>`);
      } else {
        html += `\n${scriptTag}`;
      }

      let finalBody: Buffer;

      if (wasCompressed && encoding === "gzip") {
        finalBody = gzipSync(Buffer.from(html, "utf-8"));
      } else {
        finalBody = Buffer.from(html, "utf-8");
        // Remove content-encoding since we're sending uncompressed
        delete proxyRes.headers["content-encoding"];
      }

      // Update headers
      const headers = { ...proxyRes.headers };
      headers["content-length"] = String(finalBody.length);

      // Remove transfer-encoding since we know content length
      delete headers["transfer-encoding"];

      serverRes.writeHead(proxyRes.statusCode || 200, headers);
      serverRes.end(finalBody);
    });
  });

  const app = express();
  const server = createServer(app);

  // Forward all requests through the proxy
  app.all("*", (req, res) => {
    proxy.web(req, res);
  });

  // Handle WebSocket upgrades for HMR support
  server.on("upgrade", (req: IncomingMessage, socket: Socket, head: Buffer) => {
    proxy.ws(req, socket, head, {
      target: `http://localhost:${targetPort}`,
    });
  });

  return {
    server,
    proxy,
    start: () =>
      new Promise<void>((resolve) => {
        server.listen(proxyPort, () => {
          resolve();
        });
      }),
    stop: () =>
      new Promise<void>((resolve) => {
        proxy.close();
        server.close(() => resolve());
      }),
  };
}
