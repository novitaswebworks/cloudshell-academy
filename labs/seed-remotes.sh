#!/bin/sh
# Builds /srv/git/webapp.git: the practice "GitHub" remote used by the Git course's remote lessons.
set -eu
work=$(mktemp -d)
cd "$work"
git init -q -b main
printf '# CloudCorp Webapp\n' > README.md
git add README.md && git commit -qm "Initial commit"
printf 'PORT=3000\n' > app.config
git add app.config && git commit -qm "Add app config"
printf 'db_password=changeme\n' > settings.ini
git add settings.ini && git commit -qm "Add settings with default password"
printf 'db_password=${DB_PASSWORD}\n' > settings.ini
git commit -qam "fix: read the password from the environment"
mkdir -p /srv/git
git clone -q --bare "$work" /srv/git/webapp.git
rm -rf "$work"
