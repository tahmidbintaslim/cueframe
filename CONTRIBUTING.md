# Contributing to Cueframe

Thanks for helping make design feedback easier to act on.

- **Have a question or idea?** Use [Discussions](https://github.com/tahmidbintaslim/cueframe/discussions).
- **Found a reproducible bug?** Open a [bug report](https://github.com/tahmidbintaslim/cueframe/issues/new/choose). Check existing issues first.
- **Found a security or privacy problem?** Follow [SECURITY.md](SECURITY.md), not a public issue.

## Run it locally

Use Node.js 22 or newer. Clone your fork, install with `npm ci`, then use `npm start` and open http://localhost:3000. The saved examples work without an API key. For local builds, run `npm run build`.

## Send a pull request

1. Keep each pull request focused. For a substantial workflow or dependency change, discuss the idea first.
2. Use only the public sample recordings or synthetic fixtures. Never commit customer recordings, screenshots, tokens, transcripts, or private source files.
3. Run `npm test`. If you change the review flow or UI, run `npm run test:e2e` and `npm run test:ui` after installing Chromium. Describe any checks you couldn't run.
4. Open a pull request against `main`. Explain the user-visible change and link the related issue if there is one. If you changed a public page in `site/`, include its regenerated output in `dist/`.

The standard checks use fixtures. Do not set `LIVE=1` unless you intentionally want to send the public test clip and consume a real API request. Review [the code of conduct](CODE_OF_CONDUCT.md) before participating.
