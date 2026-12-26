# Installation and operation

**What has been tested:** installation with npm and pm2 on Linux. The other routes are written to the best of our knowledge but have not been run end to end. Please report problems as an issue.

## Requirements
- Node.js 20 or 22 (LTS) and npm
- git (or download the ZIP from GitHub)
- `openssl` if the built-in HTTPS listener should be used
- A few hundred MB of disk space plus your own files

## Linux
```bash
git clone https://github.com/Hergenstadt/TechWaWi.git
cd TechWaWi
npm install --omit=dev
npm start
```
If `better-sqlite3` cannot download a prebuilt binary it compiles one; install the build tools first (Debian/Ubuntu: `sudo apt install build-essential python3`).

### Run permanently with pm2
```bash
sudo npm install -g pm2
pm2 start server.js --name wawi
pm2 save
pm2 startup      # run the command it prints
```

### Or as a systemd service
Create `/etc/systemd/system/techwawi.service` (adjust user and paths):
```ini
[Unit]
Description=TechWaWi
After=network.target

[Service]
User=techwawi
WorkingDirectory=/opt/TechWaWi
ExecStart=/usr/bin/node server.js
Restart=always
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now techwawi
journalctl -u techwawi -f
```

## Windows
1. Install Node.js 22 LTS from nodejs.org and Git for Windows.
2. In PowerShell run the four commands from the Linux section.
3. Allow Node.js in the firewall prompt for private networks.
4. For autostart use pm2 with `pm2-windows-startup`, or a task in Task Scheduler.

## macOS
Install Node.js 22 (nodejs.org or `brew install node@22`), then the same commands as on Linux.

## Docker
A `Dockerfile` and `compose.yaml` are included. **They have not been build-tested yet.**
```bash
git clone https://github.com/Hergenstadt/TechWaWi.git
cd TechWaWi
docker compose up -d --build
```
Data lives in the volumes `techwawi-data` and `techwawi-uploads`. Update with `git pull && docker compose up -d --build`. Do not use the in-app ZIP update in a container; changes to the program are lost when the container is recreated.

## HTTPS and the camera scanner
Browsers only allow camera access over HTTPS.
- If `openssl` is available, the server also listens on `https://<server-ip>:3443` with a self-signed certificate. Accept the warning once. `HTTPS_PORT=0` turns this off.
- Better: put a reverse proxy with a real certificate in front and set `TRUST_PROXY=1`.

Caddy:
```
wawi.example.com {
    reverse_proxy 127.0.0.1:3000
}
```
nginx (inside a `server` block with your certificate):
```nginx
client_max_body_size 500m;
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```
For access from outside your network, a VPN is the safest choice.

## Environment variables
| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `3000` | HTTP port |
| `HTTPS_PORT` | `3443` | HTTPS port, `0` disables it |
| `TRUST_PROXY` | see `server.js` | Which reverse proxies to trust for client addresses |
| `ANTHROPIC_API_KEY` | empty | Only for AI features; can also be set in the settings |
| `TZ` | system | Time zone |

## Backup and restore
- Everything important is in `data/` and `public/uploads/`.
- The app creates a daily backup; configure target and retention under *Settings → Backup*.
- Additionally copy both folders to another machine while the server is stopped.

## Update
```bash
# make a backup first
git pull
npm install --omit=dev
pm2 restart wawi      # or: sudo systemctl restart techwawi
```

## Troubleshooting
- **Port in use:** `PORT=8080 npm start`
- **Camera does not start:** use the HTTPS address
- **Forgot the admin password:** ask another admin; otherwise restore a backup
