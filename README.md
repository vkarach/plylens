# ChessAnalyzer

Client-only chess game review and analysis board. Stockfish runs in the browser; no backend.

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
- The app address defaults to `http://localhost:5273/`; change it on the extension options page.
- The chess.com relay works only on the candidate app origins in the manifest (`localhost`, `plylens.com`, `plylens.app`).

## License

GPL-3.0-or-later. Third-party assets and their licenses are listed in [ASSETS.md](ASSETS.md).
