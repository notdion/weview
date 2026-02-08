import { Command } from "commander";

const program = new Command();

program
  .name("peerreview")
  .description(
    "PeerReview CLI - Real-time code review for localhost environments"
  )
  .version("1.0.0");

// ===== LOGIN COMMAND =====
program
  .command("login")
  .description("Authenticate with your PeerReview API token")
  .option("--token <token>", "API token from the PeerReview dashboard")
  .option(
    "--api-base <url>",
    "API base URL",
    process.env.PEERREVIEW_API_BASE || "http://localhost:3000"
  )
  .option("--supabase-url <url>", "Supabase project URL")
  .option("--supabase-key <key>", "Supabase anon key")
  .action(async (opts) => {
    const { default: chalk } = await import("chalk");
    const { saveConfig } = await import("./config.js");

    let token = opts.token;

    if (!token) {
      // Prompt for token
      const readline = await import("readline");
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      token = await new Promise<string>((resolve) => {
        rl.question(
          chalk.cyan("? ") +
            "Paste your API token from the PeerReview dashboard: ",
          (answer: string) => {
            rl.close();
            resolve(answer.trim());
          }
        );
      });
    }

    if (!token) {
      console.log(chalk.red("No token provided. Aborting."));
      process.exit(1);
    }

    const config: Record<string, string> = { token };
    if (opts.apiBase) config.apiBase = opts.apiBase;
    if (opts.supabaseUrl) config.supabaseUrl = opts.supabaseUrl;
    if (opts.supabaseKey) config.supabaseKey = opts.supabaseKey;

    saveConfig(config);

    console.log(chalk.green("✓ Token saved successfully!"));
    console.log(
      chalk.gray(`  Config stored at ~/.peerreview/config.json`)
    );
    console.log(
      chalk.gray(`  API Base: ${opts.apiBase || "http://localhost:3000"}`)
    );
  });

// ===== START COMMAND =====
program
  .command("start [port]")
  .description("Start a review session for your local dev server")
  .option("-n, --name <name>", "Project name", "My Project")
  .option("-p, --proxy-port <port>", "Proxy server port", "9000")
  .option("--no-tunnel", "Skip creating a tunnel")
  .option("--subdomain <subdomain>", "Preferred tunnel subdomain")
  .action(async (port: string = "3000", opts) => {
    const { default: chalk } = await import("chalk");
    const { default: ora } = await import("ora");

    const targetPort = parseInt(port, 10);
    const proxyPort = parseInt(opts.proxyPort, 10);

    const { getConfig, getApiBase, checkForUpdates } = await import("./config.js");
    const config = getConfig();

    // Version check
    const updateInfo = await checkForUpdates();
    if (updateInfo.updateAvailable) {
      console.log(
        chalk.yellow(
          `  ⚠ A newer version (${updateInfo.latestVersion}) is available!`
        )
      );
      console.log(
        chalk.yellow(
          `    Run: npm install -g peerreview-cli`
        )
      );
      console.log("");
    }

    if (!config.token) {
      console.log(
        chalk.red(
          'Error: Not authenticated. Run "peerreview login" first.'
        )
      );
      process.exit(1);
    }

    const apiBase = getApiBase();

    console.log("");
    console.log(
      chalk.bold(
        `  Peer${chalk.hex("#6366f1")("Review")} CLI v1.0.0`
      )
    );
    console.log("");

    // Step 1: Start proxy server
    const spinnerProxy = ora("Starting proxy server...").start();

    try {
      const { createProxyServer } = await import("./proxy.js");

      const proxyServer = createProxyServer({
        targetPort,
        proxyPort,
        sessionId: "pending", // Will be updated after session creation
        apiBase,
        supabaseUrl: config.supabaseUrl,
        supabaseKey: config.supabaseKey,
      });

      await proxyServer.start();
      spinnerProxy.succeed(
        `Proxy server running on ${chalk.cyan(`http://localhost:${proxyPort}`)}`
      );
      spinnerProxy.stop();

      // Step 2: Start tunnel (unless --no-tunnel)
      let tunnelUrl: string | undefined;
      let tunnelInstance: { close: () => void; on: (event: string, cb: (...args: unknown[]) => void) => void } | undefined;

      if (opts.tunnel !== false) {
        const spinnerTunnel = ora("Connecting tunnel...").start();

        try {
          const { startTunnel } = await import("./tunnel.js");
          tunnelInstance = await startTunnel({
            port: proxyPort,
            subdomain: opts.subdomain,
          });
          tunnelUrl = (tunnelInstance as { url: string }).url;
          spinnerTunnel.succeed(
            `Tunnel connected: ${chalk.green.bold(tunnelUrl)}`
          );
        } catch (err) {
          spinnerTunnel.fail("Failed to create tunnel");
          console.log(
            chalk.yellow(
              "  Continuing without tunnel. Use --no-tunnel to skip."
            )
          );
        }
      }

      // Step 3: Register session
      const spinnerSession = ora("Registering session...").start();

      let sessionId: string;
      try {
        const { createSession } = await import("./api.js");
        const result = await createSession(opts.name, tunnelUrl);
        sessionId = result.session.id;
        spinnerSession.succeed(
          `Session registered: ${chalk.cyan(sessionId.substring(0, 8))}...`
        );
      } catch (err) {
        spinnerSession.fail(
          `Failed to register session: ${
            err instanceof Error ? err.message : "Unknown error"
          }`
        );
        process.exit(1);
      }

      // Step 4: Display QR code (if tunnel URL available)
      if (tunnelUrl) {
        console.log("");
        try {
          const qrcode = await import("qrcode-terminal");
          qrcode.default.generate(tunnelUrl, { small: true }, (qr: string) => {
            console.log(qr);
          });
        } catch {
          // QR code is optional
        }
      }

      // Display summary
      console.log("");
      console.log(chalk.gray("  ─────────────────────────────────────"));
      console.log(
        `  ${chalk.gray("Target:")}    http://localhost:${chalk.cyan(
          String(targetPort)
        )}`
      );
      console.log(
        `  ${chalk.gray("Proxy:")}     http://localhost:${chalk.cyan(
          String(proxyPort)
        )}`
      );
      if (tunnelUrl) {
        console.log(
          `  ${chalk.gray("Tunnel:")}    ${chalk.green.bold(tunnelUrl)}`
        );
      }
      console.log(
        `  ${chalk.gray("Session:")}   ${chalk.cyan(sessionId)}`
      );
      console.log(
        `  ${chalk.gray("Dashboard:")} ${apiBase}/session/${sessionId}`
      );
      console.log(chalk.gray("  ─────────────────────────────────────"));
      console.log("");
      console.log(
        chalk.gray("  Press Ctrl+C to stop the session")
      );
      console.log("");

      // Step 5: Setup realtime listener
      if (config.supabaseUrl && config.supabaseKey) {
        try {
          const { setupRealtime } = await import("./realtime.js");
          const { default: boxen } = await import("boxen");

          const realtime = setupRealtime({
            supabaseUrl: config.supabaseUrl,
            supabaseKey: config.supabaseKey,
            sessionId,
            onNewComment: (comment) => {
              const hasScreenshot = comment.screenshot_url
                ? chalk.gray(" [Screenshot attached]")
                : "";

              console.log(
                boxen(
                  `${chalk.bold("New Comment")} on ${chalk.cyan(comment.path)}\n\n` +
                    `${comment.text}${hasScreenshot}\n\n` +
                    chalk.gray(
                      `Position: (${comment.x}, ${comment.y})`
                    ),
                  {
                    padding: 1,
                    borderColor: "yellow",
                    borderStyle: "round",
                    title: "💬 Comment",
                    titleAlignment: "left",
                  }
                )
              );

              // System notification
              try {
                const notifier = require("node-notifier");
                notifier.notify({
                  title: "PeerReview - New Comment",
                  message: `${comment.text.substring(0, 100)}`,
                  sound: true,
                });
              } catch {
                // Optional
              }
            },
            onCommentResolved: (comment) => {
              const status = comment.unresolved
                ? chalk.yellow("reopened")
                : chalk.green("resolved");
              console.log(
                `  ${chalk.gray("→")} Comment ${chalk.cyan(
                  comment.id.substring(0, 8)
                )}... marked as ${status}`
              );
            },
            onNewLog: (log) => {
              if (
                log.type === "network_error" ||
                log.type === "console_error"
              ) {
                console.log(
                  `  ${chalk.red("✖")} ${chalk.red.bold(
                    `[${log.type.toUpperCase()}]`
                  )} ${log.message}`
                );
              } else if (log.type === "warning") {
                console.log(
                  `  ${chalk.yellow("⚠")} ${chalk.yellow(
                    `[${log.type.toUpperCase()}]`
                  )} ${log.message}`
                );
              } else {
                console.log(
                  `  ${chalk.blue("ℹ")} ${chalk.blue(
                    `[${log.type.toUpperCase()}]`
                  )} ${log.message}`
                );
              }
            },
          });

          // Clean up realtime on exit
          const cleanup = async () => {
            realtime.close();
          };

          process.on("beforeExit", cleanup);
        } catch (err) {
          console.log(
            chalk.yellow(
              "  ⚠ Realtime updates unavailable (missing Supabase config)"
            )
          );
        }
      } else {
        console.log(
          chalk.yellow(
            "  ⚠ Realtime updates unavailable. Run 'peerreview login --supabase-url <url> --supabase-key <key>' to enable."
          )
        );
      }

      // Step 6: Handle graceful shutdown
      let isShuttingDown = false;

      const gracefulShutdown = async (signal: string) => {
        if (isShuttingDown) return;
        isShuttingDown = true;

        console.log("");
        const spinnerCleanup = ora("Cleaning up...").start();

        try {
          // Mark session as ended
          const { updateSession } = await import("./api.js");
          await updateSession(sessionId, { status: "ended" });
          spinnerCleanup.text = "Session marked as ended";
        } catch {
          // Continue cleanup even if API call fails
        }

        try {
          // Close tunnel
          if (tunnelInstance) {
            tunnelInstance.close();
          }
        } catch {
          // Continue
        }

        try {
          // Stop proxy
          await proxyServer.stop();
        } catch {
          // Continue
        }

        spinnerCleanup.succeed("Session ended. Goodbye!");
        process.exit(0);
      };

      process.on("SIGINT", () => gracefulShutdown("SIGINT"));
      process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

      // Handle tunnel reconnection
      if (tunnelInstance) {
        tunnelInstance.on("close", () => {
          if (!isShuttingDown) {
            console.log(
              chalk.yellow(
                "\n  ⚠ Tunnel disconnected. Attempting to reconnect..."
              )
            );

            // Attempt reconnection
            const reconnect = async () => {
              try {
                const { startTunnel } = await import("./tunnel.js");
                const newTunnel = await startTunnel({
                  port: proxyPort,
                  subdomain: opts.subdomain,
                });
                tunnelInstance = newTunnel;
                tunnelUrl = newTunnel.url;

                console.log(
                  chalk.green(
                    `  ✓ Tunnel reconnected: ${tunnelUrl}`
                  )
                );

                // Update session with new tunnel URL
                const { updateSession } = await import("./api.js");
                await updateSession(sessionId, {
                  tunnel_url: tunnelUrl,
                });
              } catch {
                console.log(
                  chalk.red(
                    "  ✖ Failed to reconnect tunnel. Session still accessible via proxy."
                  )
                );
              }
            };

            reconnect();
          }
        });
      }
    } catch (err) {
      spinnerProxy.fail(
        `Failed to start proxy: ${
          err instanceof Error ? err.message : "Unknown error"
        }`
      );
      process.exit(1);
    }
  });

// ===== STATUS COMMAND =====
program
  .command("status")
  .description("Check current configuration and auth status")
  .action(async () => {
    const { default: chalk } = await import("chalk");
    const { getConfig, getApiBase } = await import("./config.js");

    const config = getConfig();
    const apiBase = getApiBase();

    console.log("");
    console.log(
      chalk.bold(`  Peer${chalk.hex("#6366f1")("Review")} Status`)
    );
    console.log("");
    console.log(
      `  ${chalk.gray("Authenticated:")} ${
        config.token ? chalk.green("Yes") : chalk.red("No")
      }`
    );
    console.log(`  ${chalk.gray("API Base:")}       ${apiBase}`);
    console.log(
      `  ${chalk.gray("Supabase URL:")}  ${
        config.supabaseUrl || chalk.yellow("Not configured")
      }`
    );
    console.log(
      `  ${chalk.gray("Supabase Key:")}  ${
        config.supabaseKey
          ? chalk.green("Configured")
          : chalk.yellow("Not configured")
      }`
    );
    console.log("");
  });

// ===== LOGOUT COMMAND =====
program
  .command("logout")
  .description("Remove stored credentials")
  .action(async () => {
    const { default: chalk } = await import("chalk");
    const { saveConfig } = await import("./config.js");

    saveConfig({
      token: undefined,
      apiBase: undefined,
      supabaseUrl: undefined,
      supabaseKey: undefined,
    });

    console.log(chalk.green("✓ Logged out successfully."));
  });

program.parse();
