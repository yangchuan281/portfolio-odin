#!/usr/bin/env bash
# Isolated failure drill: no Docker daemon, SSH or network.
set -euo pipefail
script=$(realpath "$(dirname "$0")/rollout.sh")
root=$(mktemp -d)
trap 'rm -rf -- "$root"' EXIT
stage="$root/.releases/stage.12345678"
mkdir -p "$stage" "$root/bin"
for file in index.html projects.html projects about demo lab status assets robots.txt sitemap.xml nginx.conf Dockerfile docker-compose.yml; do
  echo old > "$root/$file"
  echo new > "$stage/$file"
done
cat > "$root/bin/docker" <<'EOF'
#!/usr/bin/env bash
echo "$*" >> "$TEST_ROOT/commands"
if [[ $1 == inspect ]]; then echo old-image; fi
EOF
cat > "$root/bin/curl" <<'EOF'
#!/usr/bin/env bash
if grep -q old "$TEST_ROOT/index.html"; then echo 200; else echo 503; fi
EOF
chmod +x "$root"/bin/*
cd "$stage"
if TEST_ROOT="$root" PATH="$root/bin:$PATH" bash "$script" "$root" abc ""; then exit 1; fi
grep -qx old "$root/index.html"
grep -qx 'tag old-image odin-portfolio:latest' "$root/commands"
echo "Rollback test passed"
