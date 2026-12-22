# DropX Print Agent (Windows)

A separate local companion for DropX. It does **not** replace or modify the WebRTC transfer/signaling service. The existing DropX browser receiver verifies the transfer first, then forwards verified PDFs to this agent over loopback HTTP. The agent submits them to the Windows printer queue using SumatraPDF's silent print mode.

## Requirements

- Windows 10 or 11
- Node.js 22+
- SumatraPDF installed (64-bit recommended)
- A working Windows printer with its driver installed and set as the default printer (or configure a named printer)

## Install

1. Download/install Node.js 22+ and SumatraPDF on the CSC computer.
2. Open PowerShell in this folder.
3. Run:

   \`\`\`powershell
   node .\agent.mjs
   \`\`\`

4. On first run, the agent creates \`agent-token.txt\`. Copy the token from that file.
5. Keep the agent running. It listens only on \`127.0.0.1:17321\`; it is not exposed to the LAN or internet.
6. In DropX's Receive panel, paste the token, set print preferences, and enable **Auto-print verified PDFs**.

## Configuration

Optional environment variables (PowerShell):

\`\`\`powershell
$env:DROPX_ALLOWED_ORIGINS="https://dropx-six.vercel.app,http://localhost:5173"
$env:DROPX_SUMATRA_PATH="C:\Program Files\SumatraPDF\SumatraPDF.exe"
$env:DROPX_PRINTER="Your Windows printer name"
node .\agent.mjs
\`\`\`

If your DropX website uses a custom domain, add its exact origin (scheme + host, no path) to \`DROPX_ALLOWED_ORIGINS\`. Never use \`*\`.

The first-run token is a local pairing secret. Do not publish it, put it in Vercel environment variables, or share it with customers. Revoke it by deleting \`agent-token.txt\` and restarting the agent; a new token is generated.

## Print behavior

- Only integrity-verified PDFs are forwarded.
- Maximum PDF size: 25 MB.
- Copies: 1–10; paper: A4/A5/Letter/Legal; color or monochrome; optional long-edge duplex.
- SumatraPDF must be installed at the configured path.
- The agent submits to the Windows spooler. Printer/driver capabilities still determine whether color, duplex, and paper options are honored.
- Files are removed from the temporary queue folder after submission (cleanup delay: 60 seconds).

## Safety

The service binds to loopback only, validates the bearer token, checks the browser origin, accepts only PDF content with a PDF signature, caps upload size and copies, and does not expose an arbitrary command endpoint. Do not port-forward this service. The CSC operator should keep a physical emergency stop available (stop the agent process or disable auto-print in DropX).

## Troubleshooting

- **Origin not allowed:** set \`DROPX_ALLOWED_ORIGINS\` to the exact deployed DropX origin and restart.
- **Invalid pairing token:** copy the complete token from \`agent-token.txt\`, without extra spaces.
- **SumatraPDF not found:** set \`DROPX_SUMATRA_PATH\` to the actual executable path.
- **No output:** verify the Windows default printer, printer driver, paper tray, and Windows print queue. Try printing a PDF manually first.
