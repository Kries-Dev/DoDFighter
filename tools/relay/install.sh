#!/bin/bash
# Installs the DoD relay as a service on a Linux server (Ubuntu / Oracle Linux, x86 or Arm).
# Run as root, or paste as the server's startup (cloud-init) script:
#   #!/bin/bash
#   curl -fsSL --retry 10 --retry-all-errors https://raw.githubusercontent.com/Kries-Dev/DoDFighter/main/tools/relay/install.sh | bash
# Running it again updates the relay. Log: journalctl -u dod-relay
set -euo pipefail
BASE="${BASE:-https://raw.githubusercontent.com/Kries-Dev/DoDFighter/main/tools/relay}"
[ "$(id -u)" = 0 ] || { echo "Run this with sudo."; exit 1; }
case "$(uname -m)" in
    x86_64) arch=amd64 ;;
    aarch64) arch=arm64 ;;
    *) echo "Unsupported machine: $(uname -m)"; exit 1 ;;
esac

curl -fsSL --retry 10 --retry-all-errors -o /usr/local/bin/dod-relay.new "$BASE/relay-linux-$arch"
chmod 755 /usr/local/bin/dod-relay.new
mv -f /usr/local/bin/dod-relay.new /usr/local/bin/dod-relay
command -v restorecon >/dev/null && restorecon /usr/local/bin/dod-relay || true

# Oracle's images block every port but SSH in the machine's own firewall.
cat > /usr/local/bin/dod-relay-port <<'EOF'
#!/bin/bash
if command -v firewall-cmd >/dev/null && firewall-cmd --state >/dev/null 2>&1; then
    firewall-cmd --quiet --add-port=12345/tcp
elif command -v iptables >/dev/null; then
    iptables -C INPUT -p tcp --dport 12345 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport 12345 -j ACCEPT
fi
exit 0
EOF
chmod 755 /usr/local/bin/dod-relay-port

cat > /etc/systemd/system/dod-relay.service <<'EOF'
[Unit]
Description=DoD Fighter relay
Wants=network-online.target
After=network-online.target firewalld.service netfilter-persistent.service

[Service]
ExecStartPre=+/usr/local/bin/dod-relay-port
ExecStart=/usr/local/bin/dod-relay
Restart=always
RestartSec=3
DynamicUser=yes
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
MemoryMax=300M

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable dod-relay
systemctl restart dod-relay
echo "DoD relay installed and running on port 12345."
