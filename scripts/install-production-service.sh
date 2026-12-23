#!/usr/bin/env bash
set -Eeuo pipefail

app_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
unit_dir="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
unit_file="$unit_dir/xbjr-space.service"
npm_bin="$(command -v npm)"
node_bin="$(command -v node)"
node_dir="$(dirname -- "$node_bin")"

if [[ ! -f "$app_dir/.env" ]]; then
  echo "Missing $app_dir/.env; set DATABASE_URL before deploying." >&2
  exit 1
fi

echo "Installing production dependencies and preparing the database..."
cd "$app_dir"
npm ci
npx prisma generate
npm run db:migrate
npm run build

mkdir -p "$unit_dir"
cat > "$unit_file" <<EOF
[Unit]
Description=XBJR Space Next.js application
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
WorkingDirectory=$app_dir
Environment=NODE_ENV=production
Environment=HOSTNAME=127.0.0.1
Environment=PORT=3001
Environment=PATH=$node_dir:/usr/local/bin:/usr/bin:/bin
ExecStart=$npm_bin run start
Restart=always
RestartSec=5
TimeoutStartSec=120
TimeoutStopSec=30
KillSignal=SIGTERM

[Install]
WantedBy=default.target
EOF

if ! loginctl show-user "$USER" -p Linger --value 2>/dev/null | grep -qx yes; then
  echo "Enabling systemd user lingering so the app starts after reboot..."
  sudo loginctl enable-linger "$USER"
fi

systemctl --user daemon-reload
systemctl --user enable --now xbjr-space.service
systemctl --user status --no-pager xbjr-space.service
