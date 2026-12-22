# DROPX — Share Directly. Stay Private.

**Founded by Saurabh Kumar**

DROPX is a privacy-first, peer-to-peer file-sharing platform that transfers files directly between devices using WebRTC DataChannels—without uploading file contents to cloud storage.

## Core Architecture

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Vite, `vite-plugin-pwa`, Lucide icons, `qrcode`, `jsqr`.
- **Signaling Server**: Node.js + Express + WebSocket (`ws`) in `server.ts` and `server/signaling.ts`. Holds ephemeral in-memory session metadata only; zero file bytes ever pass through the signaling server.
- **Peer-to-Peer Transfer Engine** (`src/lib/transferEngine.ts`):
  - Real `RTCPeerConnection` + ordered `RTCDataChannel`.
  - Incremental `File.slice()` reading + adaptive `32 KB – 128 KB` chunks + `bufferedAmount` backpressure for multi-GB transfers without loading files into RAM.
  - Receiver streams directly to Origin Private File System (`OPFS`) when available (with `Blob` fallback) and checks `navigator.storage.estimate()` beforehand.
  - Streaming O(1)-memory `IncrementalSHA256` (`src/lib/sha256.ts`) verifies byte-for-byte integrity on every received file.
  - Optional application-layer **ECDH P-256 + HKDF + AES-256-GCM** encryption (`src/lib/crypto.ts`) via Web Crypto API on top of WebRTC DTLS.
  - Real-time `pc.getStats()` inspection identifying `Direct Local (Host)`, `Direct P2P (STUN)`, or `Relayed (TURN)` paths.

## Environment Variables

See `.env.example`:

- `PORT`: HTTP + WebSocket port (default `3000`).
- `APP_URL` / `VITE_APP_URL`: Public origin URL used in generated QR sharing links.
- `VITE_SIGNALING_URL`: Optional explicit `wss://...` signaling WebSocket endpoint if hosting frontend and signaling separately.
- `VITE_STUN_URL`: Comma-separated STUN servers (defaults to Google public STUN).
- `VITE_TURN_URL`: Comma-separated TURN/TURNS URLs for symmetric NAT fallback.
- `TURN_SECRET`: Server-side coturn `static-auth-secret` used by `/api/ice-config` to mint short-lived HMAC-SHA1 TURN credentials. **Never prefix with `VITE_`.**
- `TURN_TTL_SECONDS`: Ephemeral TURN credential lifetime (default `3600`).

## Local Development & Production Start

```bash
npm install
npm run dev      # Starts Express + WebSocket signaling + Vite dev server on port 3000
npm run build    # Builds production frontend into dist/
npm start        # Runs NODE_ENV=production node server.ts
```

## Deployment Notes

- **Persistent WebSocket Signaling**: Serverless functions (such as standard Vercel serverless routes) do not support persistent WebSocket servers. Deploy `server.ts` on a WebSocket-capable Node.js host (Render, Fly.io, Railway, Cloud Run, or a VPS), or deploy the `dist/` frontend on Vercel/Cloudflare Pages and point `VITE_SIGNALING_URL` to your WebSocket signaling server.
- **TURN Server (coturn)**: For cross-state / carrier-grade NATs where STUN direct hole-punching fails, deploy `coturn` with `use-auth-secret` matching `TURN_SECRET` and set `VITE_TURN_URL=turn:your-turn-domain:3478,turns:your-turn-domain:5349`.

## Infrastructure Cost & Bandwidth Model

- Signaling uses negligible bandwidth (~2 KB of JSON per session).
- Direct LAN and STUN-traversed P2P transfers use **zero** server file bandwidth.
- Bandwidth charges occur only when a TURN relay is required to forward encrypted packets for peers behind restrictive symmetric NATs.

## Verification & Testing Checklist

1. **Automated local verification**: Verify `IncrementalSHA256` matches Node `crypto` SHA-256, `/api/ice-config` generates valid HMAC TURN credentials without leaking secrets, and WebSocket signaling creates, authorizes, password-checks, and revokes sessions accurately.
2. **Physical two-device matrix**: Test on two real devices across:
   - Android ↔ Android, Android ↔ Windows, Windows ↔ Android
   - Same Wi-Fi, mobile hotspot, different ISPs, and different states
   - Direct WebRTC (`host` / `srflx`) and TURN relay fallback
   - Multi-GB streaming, multi-file/folder transfer, mid-transfer disconnect, SHA-256 verification, expired session, wrong password, and mobile viewport responsiveness.


## Local + Online CSC Mode

DROPX can run as a local LAN instance on a Windows CSC computer while retaining the existing public Vercel + Render deployment for online transfers. In Local Network Mode, session signaling uses the local server's same-origin `/ws` endpoint and generated QR links point to the local host. Online mode continues to use the configured `VITE_SIGNALING_URL` (Render).

See [Windows CSC local network setup](tools/dropx-local/README.md) for installation, router, QR, and data-usage instructions. A PowerShell helper is available at `tools/dropx-local/Start-DropX-Local.ps1`.

**Important:** The local instance must be built and hosted on the CSC computer. Selecting Local Network Mode on the public Vercel website does not create a local server. Test with the CSC router and two devices before relying on it in production.
