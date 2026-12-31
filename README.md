# JAV Sorter

This web-based tool was created after getting frustrated by Javinizer which results were getting more unreliable by the day.

It scans video files in a source directory, fetches metadata from multiple providers, lets you review and adjust it, then moves each file into a per-title folder in the target directory together with its NFO, poster/fanart and actor images.

## Features

### Scanning and sorting

- JAV metadata scraping from various sites including DMM, MGStage, AVWiki, ShiroutoWiki, Shiroutoname, 3xPlanet, FC2, FC2PPV (through a normally launched Chrome, which is the only way past its Cloudflare check), PaipanCon, and actress info from Minnano-AV and EroDougazo.
- Product codes are derived from the file name; release-group suffixes such as `-ub`/`-ubw` are stripped so provider searches use the original code.
- Recursive batch scan of a whole folder, per-file scan, and batch sort of multi-selected scans, all queued through a persistent task queue (SQLite).
- Files are moved when source and target share a volume and copied otherwise; a failed sort keeps the scan and reports the error.
- Recently sorted files can be undone: the video moves back to its original folder and is rescanned.
- Progress, queue, failures (with retry) and sort history are shown on the Queue page; failures persist across restarts.

### Metadata

- Per-field source priorities: for each metadata field, an ordered provider list configured in Settings decides which source wins over the default merge.
- A per-scan metadata chooser compares every provider's candidate (labeled with its source) and can apply fields from different sources independently.
- Manual search by product code, both standalone (lookup without a file) and per scan (re-search a file under a typed code instead of the file-name-derived one).
- Browser-based scraping through Blood Browser (see Prerequisites); the separate Chrome used for FD2 is shut down after a few minutes idle to save memory.

### Actress database

- Same jvThumbs.csv as Javinizer, kept in `config/jvThumbs.csv` so it can be overridden with a mounted config folder.
- `config/jvThumbs.csv` is updated each time a new actress info is found or has a new alias; bracketed annotations in alias names (e.g. 【旧名】) are cleaned out.
- Actress search is case-insensitive, including the actress chooser dialog.
- When an actress image goes down, a new one can be looked up from the actress providers and written back to the CSV, from the metadata form, the actress chooser, or the Health page's broken-image sweep.

### Library management

- File explorer with text filter, parent/home navigation and clickable folder paths.
- Scan list search and issue filters (missing cover, actresses, or title), plus bulk actions for selected scans (apply one provider's metadata, sort, remove).
- Library Health page: missing files, duplicate product codes (including the same code under different spellings), titles already present in the target folder with source/target size comparison and metadata merge into the sorted copy, missing fields, and a broken cover/actress image sweep.
- Sorted library poster wall read from the target folders, with search, watched/unwatched filtering, video preview in a new tab, and watched state that can also be toggled from the preview player.
- Provider health dashboard in Settings: per-provider success rate, average lookup time and last error; any provider can be disabled, and a failing provider no longer fails the whole scan.

### Interface

- Responsive master–detail layout that works on phones (bottom tab bar) and desktops (list + detail side by side).
- Dark/light themes, defaulting to the system preference and switchable from the header.
- Settings page for the three working directories, the metadata priorities, provider toggles, and a validating raw editor for `config/jvThumbs.csv`.

## Limitations

- Contrary to Javinizer, this was created with my own use case in mind, and is pretty much not customizable.
- Neither automated nor CLI-based sorting.

## Prerequisites

- Node 22
- Blood Browser, running as a separate process: most providers are scraped through it. It is its own browser binary — not Chrome and no Chromium — and the app talks to it over CDP. Start it before the app, for example with `blood-browser serve --cdp --port 9222` (Linux/macOS) or `docker run --rm -p 127.0.0.1:9222:9222 ghcr.io/context-dot-dev/blood-browser`. The app connects to `http://127.0.0.1:9222` by default; set `BLOOD_BROWSER_CDP_URL` (and `BLOOD_BROWSER_TOKEN` if needed) to point elsewhere. In the Docker image below, Blood Browser is started automatically alongside the app.
- Only for the FD2 provider: a normally installed Chrome or Edge on the machine running the app. FD2 sits behind a Cloudflare challenge that no automated browser passes, so the app launches your real browser (a visible window) and connects to it; the executable is auto-detected per platform, or set `CHROME_EXECUTABLE_PATH`. Without one, only FD2 lookups fail — everything else works. This also means FD2 is unavailable inside Docker unless you provide a browser in the image.

## Running

Development:

```sh
npm install
npm start
```

Production (this is what the Docker image runs):

```sh
npm run build
node .output/server/index.mjs
```

The web UI listens on port 3000; in production the realtime (socket.io) server listens on port 3001 (`VITE_SOCKET_PORT` can override it at build time).

Docker:

```sh
docker build -t namekman/jav-sorter:latest .
docker run -p 3000:3000 -p 3001:3001 -v /path/to/config:/app/config namekman/jav-sorter:latest
```

Configuration lives in `config/config.json` (source, target and FC2 target directories, plus optional metadata priorities and disabled providers) and can also be changed from the Settings page.
