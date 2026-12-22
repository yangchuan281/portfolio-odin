#!/usr/bin/env bash
set -euo pipefail
root=$1
revision=$2
domain=$3
stage=$PWD
[[ "$root" == /* && "$root" != / && "$stage" == "$root"/.releases/stage.???????? ]] || exit 2
files=(index.html projects.html projects about demo lab status assets robots.txt sitemap.xml nginx.conf Dockerfile docker-compose.yml)
compose=(docker compose -p odin-portfolio)
check() {
  local url code
  for url in http://127.0.0.1:8080/ http://127.0.0.1:8080/projects.html; do
    code=$(curl --noproxy '*' -sS --max-time 6 -o /dev/null -w '%{http_code}' "$url") || return 1
    echo "$url $code"
    [[ $code == 200 ]] || return 1
  done
  if [[ -n $domain ]]; then
    code=$(curl --noproxy '*' -sS --max-time 8 --resolve "$domain:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$domain/") || return 1
    echo "$domain $code"
    [[ $code == 200 ]] || return 1
  fi
}

previous=$(docker inspect -f '{{.Image}}' odin-portfolio 2>/dev/null || true)
changed=0
for path in "${files[@]}"; do
  diff -qr "$path" "$root/$path" >/dev/null 2>&1 || changed=1
done
if [[ $changed == 0 && -n $previous ]]; then
  check
  echo "Unchanged, verified $revision"
  cd "$root"
  rm -rf -- "$stage"
  exit 0
fi

# Build before touching the serving container. Keep old files and image for rollback.
mkdir previous
for path in "${files[@]}"; do
  if [[ -e "$root/$path" ]]; then cp -a "$root/$path" previous/; fi
done
rollback() {
  trap - ERR
  echo "Deployment failed, restoring previous version" >&2
  cd "$root"
  for path in "${files[@]}"; do
    rm -rf -- "$root/$path"
    if [[ -e "$stage/previous/$path" ]]; then cp -a "$stage/previous/$path" .; fi
  done
  if [[ -n $previous ]]; then
    docker tag "$previous" odin-portfolio:latest
    "${compose[@]}" up -d --no-build --wait --wait-timeout 90
    check
  fi
  exit 1
}
trap rollback ERR
"${compose[@]}" build
for path in "${files[@]}"; do
  rm -rf -- "$root/$path"
  cp -a "$path" "$root/"
done
cd "$root"
"${compose[@]}" up -d --no-build --wait --wait-timeout 90
check || rollback
trap - ERR
mv "$stage" "$root/.releases/before-$(date -u +%Y%m%dT%H%M%S%NZ)-$revision"
versions=("$root"/.releases/before-*)
for ((i=0; i<${#versions[@]}-3; i++)); do rm -rf -- "${versions[i]}"; done
echo "Deployed $revision"
