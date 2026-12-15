# Cloudflare deployment and verification

This is a **Cloudflare Worker with Static Assets**, not a GitHub Pages deployment. The Worker handles `/api/chat`; `public/` contains the browser files.

## Repository layout

Keep `wrangler.jsonc` in the repository root. Keep `_worker.js`, `index.html`, `app.js`, and `styles.css` inside `public/`. Keep `docs/` and `training/` as separate folders. Do not flatten the folders.

## Recommended browser-only deployment (GitHub integration)

1. Upload the complete project tree to a GitHub repository.
2. In Cloudflare Dashboard, open **Workers & Pages → Create application → GitHub**.
3. Authorize GitHub and select the repository.
4. Set the root directory to `/` (the repository root).
5. Leave the build command blank. Set deploy command to `npx wrangler deploy` if needed.
6. Confirm the Worker name is `manu-ai-infinity-v3`, matching `wrangler.jsonc`.
7. Save and deploy.

The included Wrangler config declares:

- `main`: `public/_worker.js`
- static assets directory: `./public`
- static assets binding: `ASSETS`
- Workers AI binding: `AI`

If Cloudflare's setup screen asks to add a second AI binding manually, do not create a duplicate. Check the deployed Worker settings/configuration first; the binding is already declared in `wrangler.jsonc`.

## Verify deployment

1. Visit `https://YOUR-WORKER.workers.dev/api/status`.
2. Expect JSON containing `"ai":true`. If it says false or returns an error, inspect the Worker deployment logs and confirm the `AI` binding is enabled for this Worker.
3. Visit the root Worker URL and send a simple prompt.
4. Test a current fact question. If sources are returned, open them to verify the answer independently.

A successful `/api/status` response confirms that the Worker can see its AI binding; it does not prove answer quality, live-search availability, or production readiness.

## Live-search caveat

The Worker queries DuckDuckGo's public HTML results page without an API key. This is an unofficial integration and may be throttled or changed. Only search-result snippets are provided to the model, not the full pages. The router can also make incorrect search/no-search decisions.

## Official references

- Workers Builds: https://developers.cloudflare.com/workers/ci-cd/builds/
- Static Assets: https://developers.cloudflare.com/workers/static-assets/
- Workers AI bindings: https://developers.cloudflare.com/workers-ai/configuration/bindings/
- Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
