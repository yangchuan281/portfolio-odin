#!/bin/bash
set -euo pipefail
: "${GITHUB_SHA:?missing commit}"
work=$(mktemp -d)
cp deploy/k3s/{Dockerfile,go.mod,*.go} "$work/"
mkdir "$work/public"
git archive HEAD index.html projects.html projects about status demo lab assets robots.txt sitemap.xml | tar xf - -C "$work/public"
out=$PWD
cd "$work"
export GOOS=linux GOARCH=amd64 CGO_ENABLED=0 GOPROXY=off
go test ./...
go build -trimpath -ldflags "-s -w -X main.revision=$GITHUB_SHA" -o portfolio .
tag="docker.io/opspilotlab/portfolio:site-$GITHUB_SHA"
docker build --network=none --provenance=false -t "$tag" .
docker save "$tag" | gzip -1 > "$out/images.tar.gz"
cd "$out"
sha256sum images.tar.gz > SHA256SUMS
