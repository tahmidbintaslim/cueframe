# Cueframe

[Live review](https://cueframe.tahmid.space/) · [Test the total](https://cueframe.tahmid.space/#preview) · [Find a button in source](https://cueframe.tahmid.space/?sample=ceramics#preview)

Record your screen and voice or open a narrated MP4 up to 60 seconds and 4 MB. **Record & analyze** uploads the capture when sharing stops. **Record only** and existing files stay on the device until you choose **Send and analyze**. Astra reads audio and video together, then returns timestamped revisions, visible targets and suggested edits. Review the highlight and the wording before applying changes. Download the notes before leaving the page.

## Public guides

[Features](https://cueframe.tahmid.space/features) · [Examples](https://cueframe.tahmid.space/examples) · [Docs](https://cueframe.tahmid.space/docs) · [GitHub](https://cueframe.tahmid.space/github) · [Help](https://cueframe.tahmid.space/help) · [Privacy](https://cueframe.tahmid.space/privacy)

Edit page content in `site/*.html` and shared navigation, metadata and footer in `site/build.mjs`. Run `npm run build` and commit the generated pages and sitemap in `dist/`. Other assets live directly in `dist/`.

## How it works

- The checkout demo groups four targets into three spoken requests. It combines the saved Playground review with control coordinates and replacements from a second run through the deployed API. The before/after checkout is a working example wired to explicit settings in dist/checkout.json. The price fix calculates the total from the subtotal and shipping fee.
- The ceramics example uses a separate API run. Its sample HTML is a small source excerpt for text matching. Choose source files on your computer to match other labels. Only a unique literal match with a replacement can become a patch. Layout changes need developer review.
- Source matching and patch generation happen in the browser. Text replacement does not parse code. Read the diff and run your tests. The GitHub issue composer opens an editable draft after review. It never posts on its own.
- To try a downloaded patch on a clean checkout, use a new branch. Check the paths and run `git apply --check cueframe.patch`, then `git apply cueframe.patch` and `git diff`. Review, test and commit before opening a pull request.

## Development

Use Node 22+ and run `npm ci` then `npm start`. Open http://localhost:3000. For optional local analysis, set OPENAI_API_KEY in the server environment only. Keep credentials out of Git and dist. The development server binds to loopback.

Run `npm test`. Run `npm run qa` for the complete test suite. The usual tests use fixtures. Setting LIVE=1 for the flow test uploads the public ceramics sample and consumes one real analysis request.

## Production

Vercel serves dist and api/astra. The configured production origin is https://cueframe.tahmid.space with Cloudflare DNS. Production requires OPENAI_API_KEY and a private Vercel Blob store with BLOB_READ_WRITE_TOKEN. Server checks cover media type, tracks, size, duration and origin. The demo limits usage to three requests per network address and 24 total each UTC day. This is an application limit, not a billing guarantee. The private counter contains daily HMAC identifiers and counts, with a two-day TTL. Clips are forwarded to OpenAI with one-hour file expiry, deletion requested at the end and response storage off. OpenAI retention policies still apply. The app never saves recordings to Blob. Keep private recordings out of the public examples.

## Optional pull requests

Download the patch. From a compatible Git checkout, run `node dist/cueframe-pr.mjs /path/to/cueframe.patch` to validate and print the diff locally. The optional `--publish` mode checks the synced GitHub origin and asks you to type the target repository before committing the reviewed diff on a separate branch, pushing it, and opening a pull request through your local GitHub CLI. It never merges. Only use this in trusted repositories. The browser has no GitHub credentials.

## Repeatable QA

Use Node 22+, Git, FFmpeg and Chromium. Run `npm ci`, then `npm run qa`. Install Chromium with `npx playwright install chromium` if needed. The tests also support a system Chromium at `/usr/bin/chromium` or `CHROMIUM_PATH`.

Each npm browser test command starts a dedicated server on a free loopback port and closes it at the end. Set `CUEFRAME_URL` to use a running server instead. Direct invocations of individual scripts use port 3000 by default. Set `QA_DIR` to store screenshots and axe results, otherwise a temporary directory is printed.

- `npm test` runs Node tests and verifies a saved analysis. HTTP tests use loopback sockets, real MP4s and a simulated provider. Failure-path tests intentionally log a sanitized error.
- `npm run test:e2e` checks the workspace, both examples, navigation, mobile layouts, consent and recovery. The retry test intercepts its own analysis request.
- `npm run test:ui` scans 27 states with axe and checks for overflow. After `npx playwright install firefox`, run `QA_BROWSER=firefox npm run test:e2e` and `QA_BROWSER=firefox npm run test:ui` to run the journeys, recovery and UI checks in that engine. The review, checkout, navigation and recording scripts always use Chromium. Use the same commands with `webkit` in place of `firefox` to test WebKit.
- Only run `LIVE=1 CUEFRAME_URL=https://cueframe.tahmid.space node tests/flow.cjs` when a real, billable upload of the public ceramics clip is intended. It verifies consent, the response, the visible target and a downloaded patch. No issue or pull request is posted.

## Screen and microphone capture

Record screen uses the browser picker and a microphone, with optional shared sound.
Record only stays local. Record & analyze authorizes one upload when capture ends.
Discard cancels it. The 55-second timer and 3.65 MB soft cutoff leave room for
the recorder's last chunk and the MP4 tables. The service still enforces 60 seconds
and 4 MB. The MediaRecorder output is packaged locally with Mediabunny before
analysis. Rebuild the lazy-loaded module with npm run build.

Run `npm run test:record` with Chromium and FFmpeg. The test uses
a real tab with the public ceramics HTML and a virtual microphone playing its
narration. The default test intercepts analysis and checks local capture, discard,
automatic submission and Git patch validity. FULL_CAPTURE=1 runs the whole
narration. LIVE_RECORD=1 explicitly opts into one real analysis instead. Set
CUEFRAME_URL and RECORD_DIR to choose a test host and evidence directory.
