# Cueframe

[Open the review workspace](https://cueframe.tahmid.space/)

Play the narrated checkout sample, replay a revision, or open a local recording and write your own timestamped notes. Copy the checklist or export Markdown before closing the page.

## Run locally

Use Node.js 22 or later. Run `node server/preview.mjs` and open http://localhost:3000. The prepared sample and manual review work without credentials.

## Verify

With Playwright and Chromium installed, run `CUEFRAME_URL=http://localhost:3000 node tests/review.cjs`. Set `CHROMIUM_PATH` if the browser lives outside /usr/bin/chromium.

## Publish

Vercel serves only `dist/` with the headers in `vercel.json`. Cloudflare manages DNS. The local Astra adapter and verification script live under `server/`. The public sample contains prepared revisions. Keep keys, private recordings and local environment files out of the public directory and Git.
