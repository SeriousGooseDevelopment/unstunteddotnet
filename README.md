# Unstunted

This repository contains the Unstunted website and its Cloudflare Pages Functions.
The current website is in `public/`; its server-side API handlers are in
`functions/`.

## Run locally

1. Install Node.js.
2. Copy `.dev.vars.example` to `.dev.vars` and add your Pixabay API key.
3. From this folder, run:

```sh
npx wrangler pages dev public
```

Then open the local URL printed by Wrangler. Opening `public/index.html`
directly as a file will not run the API functions.

## Deploy

The app uses Cloudflare Pages Functions and the bindings in `wrangler.toml`.
GitHub Pages can serve the static files, but it cannot run those functions, so
use Cloudflare Pages for a fully working deployment.

Keep `.dev.vars` and API keys out of Git. Set production credentials as
Cloudflare secrets.
