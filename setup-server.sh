#!/bin/bash

# ==========================================================================
# CloudShell Academy AWS Deployment Setup Script
# Target OS: Ubuntu 22.04 / 24.04 (LTS)
# Subdomain: cs-academy.duckdns.org
# ==========================================================================

set -e # Exit on error

# Configuration - CHANGE THESE
DOMAIN="cs-academy.duckdns.org"
SUBDOMAIN="cs-academy" # Just the part before .duckdns.org
EMAIL="admin@cloudshell-academy.com" # Required for SSL notifications
DUCKDNS_TOKEN="12421463-e865-42c9-a7b7-4cd0dc209953" # Get this from duckdns.org
NODE_VERSION="20"

echo "🚀 Starting server setup for $DOMAIN..."

# 1. Update and Basic Dependencies
echo "📦 Updating system packages..."
sudo apt update && sudo apt upgrade -y
sudo apt install -y curl git wget software-properties-common ca-certificates gnupg lsb-release nginx python3-certbot-nginx

# 2. Install Docker
echo "🐳 Installing Docker..."
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin

# Ensure current user can use docker without sudo
sudo usermod -aG docker $USER
echo "✅ Docker installed."

# 3. Install Node.js & PM2
echo "🟢 Installing Node.js v$NODE_VERSION and PM2..."
curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | sudo -E bash -
sudo apt install -y nodejs
sudo npm install -g pm2

# 4. DuckDNS Dynamic IP Update Setup
echo "🦆 Setting up DuckDNS update script..."
mkdir -p ~/duckdns
cat <<EOF > ~/duckdns/duck.sh
echo url="https://www.duckdns.org/update?domains=$SUBDOMAIN&token=$DUCKDNS_TOKEN&ip=" | curl -k -o ~/duckdns/duck.log -K -
EOF
chmod 700 ~/duckdns/duck.sh

# Initial update
echo "🔄 Updating DuckDNS record..."
~/duckdns/duck.sh

# Add to crontab if not already there
(crontab -l 2>/dev/null | grep -v "duck.sh" ; echo "*/5 * * * * ~/duckdns/duck.sh >/dev/null 2>&1") | crontab -
echo "✅ DuckDNS cron job added."

# 5. Nginx Configuration
echo "🌐 Configuring Nginx for $DOMAIN..."
# Use a variable for the config to avoid shell expansion issues in heredoc
NGINX_CONF="server {
    listen 80;
    server_name $DOMAIN;

    # Frontend & API
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
    }

    # Terminal WebSocket Gateway
    location /terminal {
        proxy_pass http://localhost:3005;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection \"Upgrade\";
        proxy_set_header Host \$host;
        proxy_read_timeout 86400s;
        proxy_send_timeout 86400s;
    }
}"

echo "$NGINX_CONF" | sudo tee /etc/nginx/sites-available/cloudshell > /dev/null

sudo ln -sf /etc/nginx/sites-available/cloudshell /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl restart nginx
echo "✅ Nginx configured."

# 6. Automated SSL (Certbot)
echo "🔒 Requesting SSL Certificate for $DOMAIN..."
# Attempt to obtain SSL certificate
if sudo certbot --nginx -d "$DOMAIN" --non-interactive --agree-tos -m "$EMAIL"; then
    echo "✅ SSL Certificate installed successfully!"
else
    echo "⚠️ SSL Installation failed."
fi

echo "------------------------------------------------------------------"
echo "🎉 Setup Complete!"
echo "------------------------------------------------------------------"
echo "Next Steps:"
echo "1. Run: npm install && npm run build"
echo "2. Run: pm2 restart all"
echo "------------------------------------------------------------------"
