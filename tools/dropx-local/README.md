# DROPX Local + Online Mode (CSC LAN)

DROPX keeps the existing WebRTC transfer engine and Render signaling service. This setup adds a local instance for a CSC computer:

- **Local mode:** the CSC computer serves the web app and WebSocket signaling on the LAN. Customers join using the LAN QR URL. File bytes travel directly over WebRTC on the local Wi-Fi; no mobile internet quota is used for the transfer.
- **Online mode:** the existing public Vercel frontend and Render signaling endpoint continue to handle remote transfers.
- **No cloud file storage:** neither mode uploads file contents to Render or Vercel. WebRTC may use TURN only if configured and direct connectivity fails.

## Windows CSC computer setup

1. Install Node.js 22.12+ (LTS) on the CSC Windows computer.
2. Download/clone the DropX repository to the computer.
3. Open PowerShell in the repository folder.
4. Run:

```powershell
npm install
npm run build
npm start
```

5. Allow Node.js on **Private networks** if Windows Firewall asks. Do not expose this server to Public networks or forward port 3000 on the router.
6. Find the CSC computer's local IPv4 address with:

```powershell
ipconfig
```

Look for the IPv4 Address under the Wi-Fi or Ethernet adapter, for example `192.168.1.20`.

7. Connect customer phones to the same CSC Wi-Fi and show this URL as a QR code:

`http://192.168.1.20:3000`

Replace the example address with the actual computer IP. The router must allow devices on the same LAN to communicate (disable AP/client isolation for the CSC SSID).

8. In DropX, select **Local Network Mode** before creating a session. The QR generated from the local instance points to the local computer and includes `?mode=local`, so the receiver uses the local WebSocket endpoint.

## Online mode

Continue using the existing deployment:

- Frontend: https://dropx-six.vercel.app
- Signaling: the existing Render `VITE_SIGNALING_URL` value

Do not replace or remove the existing Render environment variables. The local instance automatically uses its own same-origin `/ws` endpoint only for Local Network Mode.

## Data usage

- Local LAN transfer: does not consume mobile internet data when both devices are connected to the CSC Wi-Fi and the WebRTC path is direct-local.
- Online transfer: uses internet data on the sender/receiver connections.
- Initial download/update of the app and npm packages: requires internet. Once built, the local server serves the app from the CSC computer.
- Cloud services, online payment and remote access: require internet.

## Important limitations and security

- This mode requires the CSC computer to stay powered on and the local Node server to keep running.
- A local Wi-Fi network is required; a router without internet is sufficient.
- The customer must open the local URL, not the public Vercel URL, to avoid internet usage.
- Do not expose port 3000 to the public internet. Use a private WPA2/WPA3 Wi-Fi password and a separate guest/CSC network where possible.
- Local HTTP on a LAN IP is not a secure browser context for every browser API. Use the phone's native camera to scan the QR (rather than relying on in-page camera scanning). Some PWA install or advanced Web Crypto features may require HTTPS.
- Browser-to-browser WebRTC file transfer is direct, but the current application still requires the local server for session signaling.
- Test with two devices on the actual CSC router before production use. Some routers isolate Wi-Fi clients and will block direct LAN WebRTC.
- The existing Windows print agent is separate and must be installed/configured on the CSC computer. Automatic physical printing has not been verified on your printer yet.

## Validation checklist

- [ ] Open the local URL from the CSC computer.
- [ ] Open the same local URL from an Android phone on CSC Wi-Fi.
- [ ] Select Local Network Mode on the sending device.
- [ ] Create a test session and scan the local QR with the other device.
- [ ] Confirm the receiver connects and the connection monitor reports Direct Local (Host).
- [ ] Transfer a harmless test PDF and verify its SHA-256 status.
- [ ] Disconnect the router's internet uplink and repeat the test.
- [ ] Confirm that online mode on the public website still connects through Render.
