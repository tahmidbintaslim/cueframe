<p align="center">
  <a href="https://cueframe.tahmid.space/"><img src="dist/mark.svg" width="64" height="64" alt="Cueframe"></a>
</p>
<h1 align="center">Cueframe</h1>
<p align="center"><strong>Every edit has a timestamp.</strong><br>
Record your screen and voice, then add notes at the exact moments that need work. Replay each note, draft a GitHub issue or download a patch for a wording change.</p>
<p align="center">
  <a href="https://cueframe.tahmid.space/"><img src="https://img.shields.io/badge/live-cueframe.tahmid.space-5b3fd6" alt="Live site"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A522-339933?logo=node.js&logoColor=white" alt="Node 22 or newer">
  <img src="https://img.shields.io/badge/a11y-axe%20checked-0a7d4f" alt="Checked with axe">
</p>
<p align="center">
  <a href="https://cueframe.tahmid.space/"><img src="docs/demo.gif" width="720" alt="A reviewer points at the order total and says to add the shipping fee. Cueframe turns it into a timestamped request."></a>
</p>

## Private review

Run `npm ci --ignore-scripts` and `npm run build`, then `npm run preview:private`. Open http://127.0.0.1:3000. This loopback preview blocks analysis uploads. Use the saved examples, or record locally and turn your speech into notes on your device.

## Try it

- [Open the live review](https://cueframe.tahmid.space/): select a timestamp to replay a request without signing in.
- [Test the total](https://cueframe.tahmid.space/#preview): the checkout example from the clip above.
- [Find a button in source](https://cueframe.tahmid.space/?sample=ceramics#preview): match “change this” to a line of HTML and download a Git patch.

## Reopen a review

[Download the Cedar and Clay sample](https://raw.githubusercontent.com/tahmidbintaslim/cueframe/main/docs/cedar-and-clay.cueframe). On the homepage, choose **Open a video or saved review** and select the downloaded file. Replay the last note at 00:15, mark it done and choose **Save review** to download your edited copy.

A `.cueframe` file contains the complete recording including audio, saved notes, completion states and proposed wording. Anyone who receives the file can see all of it. Source files and repository paths stay out. To send a review to someone without Cueframe, choose **Save review**, then **Download page**: one HTML file with the video and notes. For a text-only handoff, choose **Markdown**.

## What it does

- **Record or open a clip.** Record up to 10 minutes with your microphone or open a compatible MP4, MOV or WebM. The 60-second, 4 MB limit applies to automatic analysis.
- **Nothing uploads until you say so.** **Record & analyze** uploads the capture when sharing stops. **Record only** and opened files stay on your device until you choose **Send and analyze**.
- **Make a checklist.** Pause playback and add a note. The saved examples show how automatic analysis can link spoken requests to visible targets when the service is available.
- **Hand it to a developer.** Draft a GitHub issue, or match a wording change to local source files and download a patch. Cueframe never posts, commits or merges on its own.

## Quickstart

```bash
git clone https://github.com/tahmidbintaslim/cueframe.git
cd cueframe
npm ci
npm start          # http://localhost:3000
```

Set `CUEFRAME_LOCAL_ONLY=1` to pause automatic analysis on a deployment. The recorder, local notes, issue drafts, patches and saved samples stay available. The server rejects analysis uploads before reserving quota. Remove the flag and redeploy to re-enable processing once the service is ready. For live analysis, set `OPENAI_API_KEY` in the server environment (see `.env.example`).

## Public guides

[Features](https://cueframe.tahmid.space/features) · [Examples](https://cueframe.tahmid.space/examples) · [Docs](https://cueframe.tahmid.space/docs) · [GitHub](https://cueframe.tahmid.space/github) · [Help](https://cueframe.tahmid.space/help) · [Privacy](https://cueframe.tahmid.space/privacy)

Edit page content in `site/*.html` and shared navigation, metadata and footer in `site/build.mjs`. Run `npm run build` and commit the generated pages and sitemap in `dist/`. Other assets live directly in `dist/`.

## Community

[Ask a question or share an idea](https://github.com/tahmidbintaslim/cueframe/discussions) · [Report a bug](https://github.com/tahmidbintaslim/cueframe/issues/new/choose) · [Contribute](CONTRIBUTING.md) · [Report a security issue privately](SECURITY.md)

If Cueframe helps you, [support development](https://buymeacoffee.com/09071998). Sponsoring is optional and doesn't affect feature access or support priority.

## License

Cueframe’s source code is available under the [MIT License](LICENSE). Third-party components retain their own notices and license terms.

## Architecture

![Cueframe architecture](docs/architecture.svg)

Source: `docs/architecture.excalidraw` (open it at [excalidraw.com](https://excalidraw.com)).

## Monitoring and analytics

- Sentry: set `SENTRY_DSN` in the Vercel environment. The API functions then report analysis failures (the fixed failure step only, no clip, prompt or provider text) and warn/error logs, with 10% trace sampling. Unset, Sentry stays off.
- Microsoft Clarity: set `CLARITY_PROJECT_ID` for Production. `site/build.mjs` adds `/clarity.js` to the pages only when Vercel builds Production with that variable; `clarity.js` loads the tag once the browser is idle. Local builds and the committed `dist/` pages carry no tag.
- Variable names are in `.env.example`.

## How it works

- The checkout demo groups four targets into three spoken requests. It combines the saved Playground review with control coordinates and replacements from a second run through the deployed API. The before/after checkout is a working example wired to explicit settings in dist/checkout.json. The price fix calculates the total from the subtotal and shipping fee.
- The ceramics example uses a separate API run. Its sample HTML is a small source excerpt for text matching. Choose source files on your computer to match other labels. Only a unique literal match with a replacement can become a patch. Layout changes need developer review.
- Source matching and patch generation happen in the browser. Text replacement does not parse code. Read the diff and run your tests. The GitHub issue composer opens an editable draft after review. It never posts on its own.
- To try a downloaded patch on a clean checkout, use a new branch. Check the paths and run `git apply --check cueframe.patch`, then `git apply cueframe.patch` and `git diff`. Review, test and commit before opening a pull request.

## Development

Use Node 22+ and run `npm ci` then `npm start`. Open http://localhost:3000. For optional local analysis, set OPENAI_API_KEY in the server environment only. Keep credentials out of Git and dist. The development server binds to loopback.

Open [/device](https://cueframe.tahmid.space/device) for a four-second local microphone and checkout frame check. The check never saves or sends microphone audio.

Run `npm test`. Run `npm run qa` for the complete test suite. The usual tests use fixtures. Setting LIVE=1 for the flow test uploads the public ceramics sample and consumes one real analysis request.

## Production

Vercel serves dist and api/astra. The configured production origin is https://cueframe.tahmid.space with Cloudflare DNS. Set `CUEFRAME_LOCAL_ONLY=1` to disable analysis uploads. Automatic analysis requires OPENAI_API_KEY and a private Vercel Blob store with BLOB_READ_WRITE_TOKEN. Server checks cover media type, tracks, size, duration and origin. The demo limits usage to three requests per network address and 24 total each UTC day. This is an application limit, not a billing guarantee. The private counter contains daily HMAC identifiers and counts, with a two-day TTL. Clips are forwarded to OpenAI with one-hour file expiry, deletion requested at the end and response storage off. OpenAI retention policies still apply. The app never saves recordings to Blob. Keep private recordings out of the public examples.

### Verify a deployment

Wait for Vercel to mark the intended main commit ready, then run `EXPECT_LOCAL_ONLY=1 npm run test:release` for a local-only release. For a release with automatic analysis enabled, omit the environment flag. The check uses the production domain by default. Set `CUEFRAME_URL` to test a different deployment.

At both mobile and desktop widths, Chromium opens the public sample, plays a revision, changes its completion state, downloads and reopens the review, then matches a source label. The check blocks uploads and third-party requests. It does not verify provider access or physical recording devices.

## Optional pull requests

Download the patch. From a compatible Git checkout, run `node dist/cueframe-pr.mjs /path/to/cueframe.patch` to validate and print the diff locally. The optional `--publish` mode checks the synced GitHub origin and asks you to type the target repository before committing the reviewed diff on a separate branch, pushing it, and opening a pull request through your local GitHub CLI. It never merges. Only use this in trusted repositories. The browser has no GitHub credentials.

## Repeatable QA

Use Node 22+, Git, FFmpeg and Chromium. Run `npm ci`, then `npm run qa`. Install Chromium with `npx playwright install chromium` if needed. The tests also support a system Chromium at `/usr/bin/chromium` or `CHROMIUM_PATH`.

Each npm browser test command starts a dedicated server on a free loopback port and closes it at the end. Set `CUEFRAME_URL` to use a running server instead. Direct invocations of individual scripts use port 3000 by default. Set `QA_DIR` to store screenshots and axe results, otherwise a temporary directory is printed.

- `npm test` runs Node tests and verifies a saved analysis. HTTP tests use loopback sockets, real MP4s and a simulated provider. Failure-path tests intentionally log a sanitized error.
- `npm run test:e2e` checks the workspace, both examples, navigation, mobile layouts, consent and recovery. The retry test intercepts its own analysis request.
- `npm run test:ui` scans 37 states with axe and checks for overflow. After `npx playwright install firefox`, run `QA_BROWSER=firefox npm run test:e2e` and `QA_BROWSER=firefox npm run test:ui` to run the journeys, recovery and UI checks in that engine. The review, checkout, navigation and recording scripts always use Chromium. Use the same commands with `webkit` in place of `firefox` to test WebKit.
- Only run `LIVE=1 CUEFRAME_URL=https://cueframe.tahmid.space node tests/flow.cjs` when a real, billable upload of the public ceramics clip is intended. It verifies consent, the response, the visible target and a downloaded patch. No issue or pull request is posted.

## Screen and microphone capture

Record your own uses the browser picker and a microphone, with optional shared sound.
Record only stays local. Record & analyze authorizes one upload when capture ends.
Discard cancels it. For analysis, the 55-second timer and 3.65 MB soft cutoff leave room for
the recorder's last chunk and the MP4 tables. The service still enforces 60 seconds
and 4 MB. The MediaRecorder output is packaged locally with Mediabunny before
analysis. Rebuild the lazy-loaded module with npm run build.

Run `npm run test:record` with Chromium and FFmpeg. The test uses
a real tab with the public ceramics HTML and a virtual microphone playing its
narration. The default test intercepts analysis and checks local capture, discard,
automatic submission and Git patch validity. FULL_CAPTURE=1 runs the whole
narration. LIVE_RECORD=1 explicitly opts into one real analysis instead. Set
CUEFRAME_URL and RECORD_DIR to choose a test host and evidence directory.
