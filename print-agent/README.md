# DROPX Windows Local Print Agent & Local Wi-Fi Setup

This agent connects your Windows CSC computer's real printers to the DROPX CSC Print Queue — either on **Local Wi-Fi (offline, zero mobile data)** or connected to your online server.

## 1. Requirements on the Windows CSC PC
- **Node.js 22+** (free)
- **SumatraPDF** (recommended, free & open-source) installed at `C:\Program Files\SumatraPDF\SumatraPDF.exe` for silent PDF printing with exact **copies, page range, duplex, color/B&W, paper size, and orientation** flags.

## 2. Running DROPX Locally on CSC Wi-Fi (Zero Mobile Data)
1. On the Windows CSC PC, build the production frontend once while connected to internet:
   ```powershell
   npm ci
   npm run build
   ```
2. Start the local DROPX web + WebSocket + CSC server:
   ```powershell
   $env:NODE_ENV="production"
   $env:PORT="3000"
   node server.ts
   ```
3. Allow inbound TCP port `3000` on **Private Wi-Fi** in Windows Defender Firewall so customer phones on the same Wi-Fi can open the QR URL (`http://192.168.x.x:3000`):
   ```powershell
   New-NetFirewallRule -DisplayName "DROPX Local CSC" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow -Profile Private
   ```
4. Open `http://localhost:3000/operator`, claim your Operator Password (first run only), and generate a **Print Agent Token**.

## 3. Starting the Print Agent
Create `print-agent/.env`:
```env
DROPX_SERVER_URL=http://127.0.0.1:3000
DROPX_AGENT_TOKEN=dxp_paste_your_generated_token_here
DROPX_AGENT_NAME=CSC-COUNTER-PC-1
SUMATRA_PDF_PATH=C:\Program Files\SumatraPDF\SumatraPDF.exe
```
Then run `start-agent.bat` (or `node dropx-print-agent.mjs`).

## 4. Free-Tier & Browser Notes
- **Vercel / Render Free Tier**: When using Online Mode via Render's free tier, the backend may sleep after inactivity (~30-60s cold start). Uploaded print documents are auto-deleted after the configured retention window (`retentionHours`, default 24h).
- **Local Mode**: Once the customer scans the local LAN QR code (`http://192.168.x.x:3000`), all frontend assets, PDF tools, WebSocket signaling, WebRTC transfers, queue updates, receipts, and printing work completely offline over your CSC Wi-Fi router without mobile internet data.
- **Security**: Never commit `print-agent/.env` or expose `DROPX_AGENT_TOKEN` in frontend `VITE_*` variables.
