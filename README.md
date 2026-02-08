# PeerReview

**Real-time code review for localhost environments.**

PeerReview lets anyone leave visual feedback on your running local dev server — no deployment needed. It works by spinning up a proxy that injects a comment overlay into your site, exposing it via a tunnel, and syncing everything in real-time.

---

## Architecture

```
┌─────────────────┐     ┌──────────────┐     ┌──────────────────┐
│  Your Dev Server│────▶│ CLI Proxy    │────▶│  localtunnel     │
│  localhost:3000  │     │ localhost:9000│     │  *.loca.lt       │
└─────────────────┘     └──────┬───────┘     └────────┬─────────┘
                               │ injects               │
                        ┌──────▼───────┐     ┌────────▼─────────┐
                        │  overlay.js  │     │  Reviewer opens  │
                        │  (widget SDK)│     │  tunnel URL      │
                        └──────┬───────┘     └────────┬─────────┘
                               │                      │
                        ┌──────▼──────────────────────▼──────┐
                        │         Supabase (Realtime DB)      │
                        │  comments, sessions, logs, storage  │
                        └──────┬──────────────────────┬──────┘
                               │                      │
                        ┌──────▼───────┐     ┌────────▼─────────┐
                        │  CLI Terminal │     │  Web Dashboard   │
                        │  (live feed)  │     │  (Next.js)       │
                        └──────────────┘     └──────────────────┘
```

## Monorepo Structure

```
peer-review/
├── web/                    # Next.js 15 Dashboard
│   ├── src/
│   │   ├── app/
│   │   │   ├── api/        # REST API routes
│   │   │   │   ├── auth/   # Auth callback + CLI token generation
│   │   │   │   ├── comments/    # CRUD for comments
│   │   │   │   ├── sessions/    # CRUD for sessions
│   │   │   │   ├── session-logs/ # Console/network error logs
│   │   │   │   └── version/     # CLI version check endpoint
│   │   │   ├── dashboard/  # Protected dashboard page
│   │   │   ├── login/      # GitHub/Google OAuth login
│   │   │   ├── session/[id]/ # Live session view
│   │   │   └── settings/   # CLI token management
│   │   ├── components/     # React components
│   │   │   ├── LiveFeed.tsx      # Realtime comment feed
│   │   │   ├── SessionList.tsx   # Session list with realtime updates
│   │   │   └── SessionLogs.tsx   # Error/network log viewer
│   │   └── lib/            # Shared utilities
│   │       ├── supabase.ts       # Client-side Supabase client
│   │       ├── supabase-server.ts # Server-side Supabase client
│   │       ├── database.types.ts  # TypeScript types for DB
│   │       ├── auth.ts           # CLI token verification
│   │       └── rate-limit.ts     # API rate limiting
│   ├── public/sdk/
│   │   ├── overlay.js      # Full overlay widget source
│   │   └── overlay.min.js  # Minified (auto-built with esbuild)
│   └── scripts/
│       └── build-overlay.mjs # esbuild script for overlay
│
├── cli/                    # Node.js CLI Tool
│   ├── src/
│   │   ├── index.ts        # Main entry - commander program
│   │   ├── config.ts       # Config file management (~/.peerreview/)
│   │   ├── api.ts          # API client for web dashboard
│   │   ├── proxy.ts        # Express + http-proxy with HTML injection
│   │   ├── tunnel.ts       # localtunnel wrapper
│   │   └── realtime.ts     # Supabase realtime subscriptions
│   ├── bin/index.js        # CLI entrypoint
│   └── tsup.config.ts      # Build configuration
│
└── supabase/
    └── migrations/         # SQL migration files (run in Supabase SQL Editor)
        ├── 001_create_profiles.sql
        ├── 002_create_sessions.sql
        ├── 003_create_comments.sql
        ├── 004_create_session_logs.sql
        ├── 005_create_cli_tokens.sql
        └── 006_create_storage_bucket.sql
```

## Prerequisites

- [Node.js](https://nodejs.org/) >= 18
- A [Supabase](https://supabase.com/) project (free tier works)
- GitHub OAuth app configured in Supabase Auth

## Setup

### 1. Clone and Install

```bash
git clone https://github.com/notdion/weview.git
cd weview
npm install
cd web && npm install
cd ../cli && npm install
```

### 2. Supabase Setup

1. Create a new project at [supabase.com](https://supabase.com/)
2. Run each SQL migration file from `supabase/migrations/` in your Supabase SQL Editor (in order, 001 through 006)
3. Enable Realtime on the `comments` and `session_logs` tables (this is done in the migration, but verify in Supabase Dashboard > Database > Replication)
4. Configure GitHub OAuth in Supabase Dashboard > Authentication > Providers

### 3. Configure Environment

Copy the environment template for the web app:

```bash
cd web
cp .env.local.example .env.local
```

Edit `web/.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key-here
```

### 4. Run the Web Dashboard

```bash
cd web
npm run dev
```

The dashboard will be available at `http://localhost:3000`.

### 5. Set Up the CLI

```bash
cd cli
npm run build     # Build the CLI
npm link          # Make `peerreview` command available globally
```

### 6. Authenticate the CLI

1. Sign into the web dashboard
2. Go to **Settings** and generate a CLI API Token
3. Run:

```bash
peerreview login \
  --api-base http://localhost:3000 \
  --supabase-url https://your-project-id.supabase.co \
  --supabase-key your-anon-key
```

Paste your API token when prompted.

## Usage

### Start a Review Session

With your local dev server running (e.g., on port 3000):

```bash
peerreview start 3000 --name "My Project"
```

This will:
1. Start a proxy server on port 9000
2. Inject the review overlay widget into your site
3. Create a public tunnel URL
4. Display a QR code for mobile testing
5. Register the session on the dashboard
6. Listen for real-time comments in your terminal

### CLI Commands

| Command | Description |
|---------|-------------|
| `peerreview login` | Authenticate with API token |
| `peerreview start [port]` | Start a review session |
| `peerreview status` | Check auth and config status |
| `peerreview logout` | Remove stored credentials |

### Start Command Options

| Option | Default | Description |
|--------|---------|-------------|
| `-n, --name <name>` | "My Project" | Project name for the session |
| `-p, --proxy-port <port>` | 9000 | Port for the proxy server |
| `--no-tunnel` | false | Skip tunnel creation |
| `--subdomain <name>` | auto | Preferred tunnel subdomain |

## Features

### For Reviewers (via Tunnel URL)
- **Click-to-Comment**: Toggle comment mode and click anywhere on the page
- **Screenshot Capture**: Attach a screenshot with each comment using html2canvas
- **Visual Pins**: See all comments as colored pins on the page
- **Keyboard Shortcuts**: Ctrl/Cmd+Enter to submit, Escape to cancel

### For Developers (via CLI Terminal)
- **Live Comment Feed**: See new comments appear in real-time with boxen-styled notifications
- **Error Alerts**: Console errors and failed network requests from reviewers are captured and displayed
- **System Notifications**: Desktop notifications for new comments (via node-notifier)
- **QR Code**: Scan to open on mobile devices
- **Auto-Reconnect**: Tunnel automatically reconnects on disconnect
- **Graceful Shutdown**: Ctrl+C cleanly ends the session

### For Teams (via Web Dashboard)
- **Session Management**: View all active and past review sessions
- **Live Feed**: Real-time comment stream with resolve/unresolve actions
- **Error Logs**: Console errors and network failures captured from reviewers
- **Screenshot Viewer**: Click any comment to see the attached screenshot
- **Token Management**: Generate and revoke CLI API tokens

## How the Overlay Works

The overlay (`web/public/sdk/overlay.js`) is a self-contained vanilla JS widget that:

1. Creates a Shadow DOM to isolate styles from the host site
2. Adds a floating toggle button for comment mode
3. Captures clicks at (x, y) coordinates
4. Shows a comment form with screenshot capability
5. Renders existing comments as pins
6. Intercepts `console.error`, `fetch`, and `XMLHttpRequest` to capture errors
7. Batches and sends error logs to the backend every 3 seconds
8. Subscribes to Supabase Realtime for live pin updates (resolve/unresolve)

The overlay is injected by the CLI proxy server into every HTML response before `</body>`.

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Web Dashboard | Next.js 15, React 19, Tailwind CSS v4 |
| Database & Auth | Supabase (PostgreSQL, Auth, Storage, Realtime) |
| CLI | Commander.js, Express, http-proxy, localtunnel |
| Overlay Widget | Vanilla JS, Shadow DOM, html2canvas |
| Build Tools | tsup (CLI), esbuild (overlay), TypeScript |
| Rate Limiting | In-memory (dev), Upstash Redis (production) |

## API Routes

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/comments?session_id=` | None | List comments for a session |
| POST | `/api/comments` | Optional | Create a comment (with optional screenshot) |
| PATCH | `/api/comments/[id]` | None | Update comment (resolve/unresolve) |
| GET | `/api/sessions` | None | List sessions |
| POST | `/api/sessions` | CLI Token | Create a session |
| GET | `/api/sessions/[id]` | None | Get session details |
| PATCH | `/api/sessions/[id]` | CLI Token | Update session (status, tunnel_url) |
| GET | `/api/session-logs?session_id=` | None | List session logs |
| POST | `/api/session-logs` | None | Create logs (supports batch) |
| POST | `/api/auth/cli-token` | Session | Generate a CLI token |
| GET | `/api/auth/callback` | None | OAuth callback handler |
| GET | `/api/version` | None | Get current API version |

## Database Schema

### profiles
Automatically created via trigger when a user signs up.

### sessions
Review sessions created by the CLI `start` command.

### comments
Visual comments placed on the reviewed page with (x, y) coordinates.

### session_logs
Captured console errors and network failures from reviewers.

### cli_tokens
Long-lived API tokens for CLI authentication.

## Production Deployment

### Web Dashboard
Deploy to Vercel, Netlify, or any Node.js hosting:

```bash
cd web
npm run build    # Builds overlay + Next.js
npm run start    # Start production server
```

### CLI
Publish to npm:

```bash
cd cli
npm run build
npm publish
```

Users install with:
```bash
npm install -g peerreview-cli
```

### Environment Variables (Production)

| Variable | Description |
|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon/public key |
| `UPSTASH_REDIS_REST_URL` | (Optional) Upstash Redis URL for rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | (Optional) Upstash Redis token |

## Development

### Run Everything Locally

Terminal 1 - Web Dashboard:
```bash
cd web && npm run dev
```

Terminal 2 - Your test app (any dev server):
```bash
# Example: a simple HTTP server
npx serve ./my-test-site -p 5000
```

Terminal 3 - CLI:
```bash
cd cli && npm run build
node dist/index.js start 5000 --name "Test Review"
```

### Testing with `npm link`

```bash
cd cli
npm link
peerreview start 5000 --name "Test"
```

## License

MIT
