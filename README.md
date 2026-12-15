# MANU AI INFINITY V3.2 — Flat GitHub Upload

This package places every included file directly in one directory so you can select and upload them together.

## Cloudflare deployment

- `wrangler.jsonc` uses `_worker.js` as the Worker entry point.
- Static assets are configured from the repository root (`.`).
- The app files (`index.html`, `app.js`, `styles.css`) and Worker (`_worker.js`) are all at the root.
- Configure Cloudflare Workers Builds with repository root `/`, no build command, and `npx wrangler deploy`.

## Important visibility note

Because this is a flat package, the root is also the static-assets directory. The documentation and experimental training files are included and may be publicly reachable as static files. Do not add secrets, credentials, private data, or API keys to this repository.

The live chat still requires Cloudflare Workers AI with a binding named `AI`. This project uses a hosted Cloudflare model; it is not a standalone offline AI model.
