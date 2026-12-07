# Plylens

Chess game review and analysis board that runs entirely in your browser: [plylens.vkarach.com](https://plylens.vkarach.com/). Stockfish runs locally, there is no backend, and your games and evaluations stay on your device.

![Plylens reviewing a game: every move gets a verdict badge and a short note](docs/media/brilliant.gif)

## Features

- Full game review: every move classified (brilliant, great, best, mistake, blunder and so on), per-side accuracy, an estimated "played like" rating, key moments and the opening name.
- Free analysis board with live engine lines, variations and comments.
- Play against a bot from 600 to 3000: [Maia-3](https://github.com/CSSLab/maia-platform-frontend) by CSSLab for human-like play up to 2600, Stockfish above. Optional clock, take backs and hints.
- Import from chess.com and lichess by username or link, or paste a PGN or FEN.
- Local library of reviewed games and cached engine evaluations (IndexedDB); the current game survives a reload.
- Installable as an app, works offline after the first load.

## Develop

```sh
npm install
npm run dev
npm test
```

The dev and preview servers send COOP/COEP headers so the threaded Stockfish builds can use SharedArrayBuffer.

## Browser extension

Opens the current chess.com or lichess game in the analyzer with one click, and lets the app fetch chess.com data when the browser blocks it.

```sh
npm run build:ext
```

- Firefox: `about:debugging` > This Firefox > Load Temporary Add-on > `extension/dist/firefox/manifest.json`.
- Chrome: `chrome://extensions` > Developer mode > Load unpacked > `extension/dist/chrome`.
- The app address defaults to `https://plylens.vkarach.com/`; for local development set `http://localhost:5273/` on the extension options page.
- Check: run `npm run dev`, open a finished lichess or chess.com game and click "Analyze in Plylens"; the app opens with the game.
- An unfinished game shows a message under the button and opens no tab; non-game pages have no button.
- Relay check: with the extension loaded, import games by chess.com username in the app.
- The chess.com relay works only on the candidate app origins in the manifest (`localhost`, `plylens.vkarach.com`).

## Deploy

Static site at `https://plylens.vkarach.com/`, served by nginx on the deploy server behind Cloudflare. Pushing to `main` runs `.github/workflows/deploy.yml`: test, check, build, upload to `~/projects/plylens/releases/<sha>`, atomic switch of `current`, keep 5 releases.

One-time setup:

1. Add the repo secrets `DEPLOY_HOST`, `DEPLOY_USER`, `DEPLOY_SSH_KEY`.
2. On the server run `deploy/bootstrap.sh`, copy `deploy/plylens.vkarach.com.conf` to `/etc/nginx/conf.d/`, then `sudo nginx -t && sudo systemctl reload nginx`.
3. In Cloudflare add a proxied A record `plylens` pointing to the server IP.

Local production check: `npm run build -w app && npm run preview -w app` serves `http://localhost:5274/` with the isolation headers and the service worker.

## License

GPL-3.0-or-later. Third-party assets and their licenses are listed in [ASSETS.md](ASSETS.md).
