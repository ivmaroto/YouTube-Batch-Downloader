# YouTube Batch Downloader

[![CI](https://github.com/ivmaroto/YouTube-Batch-Downloader/actions/workflows/ci.yml/badge.svg)](https://github.com/ivmaroto/YouTube-Batch-Downloader/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A Windows desktop app to search YouTube videos, add them to a download queue and process the whole queue with a single action.

Built for personal use: no Google account and no setup required. A non-technical user can use it right after installing it.

> **Status:** MVP complete. Download the Windows installer from [Releases](https://github.com/ivmaroto/YouTube-Batch-Downloader/releases).

---

## Table of contents

- [Installation](#installation)
- [Features](#features)
- [Non-functional requirements](#non-functional-requirements)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Development setup](#development-setup)
- [Building and releasing](#building-and-releasing)
- [Available scripts](#available-scripts)
- [Project structure](#project-structure)
- [Development conventions](#development-conventions)
- [Roadmap](#roadmap)
- [Testing strategy](#testing-strategy)
- [Disclaimer](#disclaimer)
- [Third-party software](#third-party-software)
- [License](#license)

---

## Installation

1. Open the latest [release](https://github.com/ivmaroto/YouTube-Batch-Downloader/releases) and download `YouTube Batch Downloader_<version>_x64-setup.exe` (recommended, no administrator rights needed) or the `.msi`.
2. Run it. The installers are not code-signed, so Windows SmartScreen may show "Windows protected your PC": click **More info** → **Run anyway**.
3. Open **YouTube Batch Downloader** from the Start menu. Nothing else needs to be installed: yt-dlp and FFmpeg come with the app.

---

## Features

### MVP scope

- Search videos by text.
- Display search results.
- Add videos to a download queue.
- Remove videos from the queue.
- Clear the whole queue.
- Choose the destination folder.
- Process the download queue.
- Show the progress of each download.
- Show download errors.
- Session download history.

### Out of scope

- Google sign-in.
- Subscription management.
- Playlist or full-channel downloads.
- MP3 downloads.
- Scheduled downloads.
- User accounts.
- Cloud sync.

### Main screen

```
-------------------------------------------------
Search video
[___________________] [Search]
-------------------------------------------------
Results
[+] Video 1
[+] Video 2
[+] Video 3
-------------------------------------------------
Download queue
Video A
Video B
Video C
[Remove]  [Clear queue]
-------------------------------------------------
[Process queue]
-------------------------------------------------
Status
Video A - 100%
Video B - 40%
Video C - Pending
-------------------------------------------------
```

---

## Non-functional requirements

| Area            | Requirement                                                               |
| --------------- | ------------------------------------------------------------------------- |
| Platform        | Windows 11 (possible future Linux support).                               |
| Performance     | Queues of at least 100 videos without blocking the UI.                    |
| User experience | Simple, modern and clean UI. Fewer than three clicks to start a download. |

---

## Tech stack

| Layer                  | Technology                                          |
| ---------------------- | --------------------------------------------------- |
| Desktop                | [Tauri 2](https://v2.tauri.app/) (Rust)             |
| Frontend               | React 19 + TypeScript (strict) + Vite               |
| Styling                | Tailwind CSS 4                                      |
| State management       | Zustand                                             |
| Downloads              | [yt-dlp](https://github.com/yt-dlp/yt-dlp) + ffmpeg |
| Local persistence      | JSON in the app data directory                      |
| Code quality           | ESLint, Prettier, rustfmt, Clippy                   |
| Continuous integration | GitHub Actions                                      |

---

## Architecture

The UI is split into four modules, each with a single responsibility:

```
UI
│
├── Search Module     → search and result display
├── Queue Module      → add and remove items, queue persistence
├── Download Module   → yt-dlp communication, progress and errors
└── Settings Module   → destination folder and download settings
```

### Main flow

```
Search video → Results → Add to queue → Process queue → Download → Done
```

### Responsibilities

- **Rust (core):** everything related to processes and the system. It runs yt-dlp, parses its progress, cancels downloads, limits concurrent downloads and accesses the disk. This keeps the UI responsive, even with queues of more than 100 videos.
- **React (UI):** only renders state and sends user actions through Tauri commands. Progress arrives as events.

### Technical decisions

- **Search without an API key:** uses `yt-dlp "ytsearch20:query"`, so neither the YouTube Data API nor its quotas are needed.
- **yt-dlp and ffmpeg bundled** with the app as _sidecars_. ffmpeg is required to merge video and audio above 720p.
- **Local JSON persistence**, no database: the queue is saved in `queue.json` and the settings in `settings.json`, both in the app data folder.
- **Downloads:** "Process queue" sends the queued video ids, the chosen quality and the destination folder to Rust, which downloads them in queue order, two at a time, named `Title [id].ext`. Each change of state is emitted as a `download-status` event, and `download-finished` is emitted when the whole batch is done.
- **Quality:** 1080p, 720p and 480p download the best streams up to that height and always produce MP4 (1080p is the default). "Best available" has no limit; it keeps MP4 when the streams fit in it and falls back to MKV otherwise, as happens with most 4K and HDR videos.
- **File manager:** completed videos have a _Show in folder_ action and the destination folder can be opened from the settings. Both go through two narrow Rust commands (`reveal_file`, `open_folder`) that only accept existing absolute paths of the expected kind, instead of exposing the opener plugin's generic `open_path`, so the UI can never launch an executable.
- **App icon:** drawn in `app-icon.svg`. After editing it, regenerate the icons with `npx tauri icon app-icon.svg` and keep only the files listed under `bundle.icon` in `tauri.conf.json` (plus `icon.png`).
- **yt-dlp updates:** YouTube changes often break yt-dlp, and fixes ship within days. On every start the app copies the bundled yt-dlp into `%LOCALAPPDATA%\com.ivmaroto.youtubebatchdownloader\bin` and runs yt-dlp's own updater there (`yt-dlp --update`, which verifies the published checksums). Searches and downloads switch to that copy once it is ready, and keep using the bundled one if the update fails (for example, offline). The install folder is never modified: it is read-only without administrator rights for MSI installs, and an installer repair would revert it. A newer app version that bundles a newer yt-dlp replaces an older copy.
- **Destination folder:** chosen with the system folder picker (`tauri-plugin-dialog`, limited to opening folders). Until the user picks one, videos go to their Downloads folder; the path is not stored, so it follows the system if it changes.

---

## Development setup

### Prerequisites

- [Node.js](https://nodejs.org/) 22 or later.
- Stable [Rust](https://rustup.rs/).
- Windows: [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the _Desktop development with C++_ workload. WebView2 ships with Windows 11.

See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/) for details.

### Steps

```bash
git clone https://github.com/ivmaroto/YouTube-Batch-Downloader.git
cd YouTube-Batch-Downloader
npm ci
npm run tauri dev
```

`npm ci` also downloads the pinned [yt-dlp](https://github.com/yt-dlp/yt-dlp) and [ffmpeg](https://github.com/eugeneware/ffmpeg-static) releases into `src-tauri/binaries/`, each verified against its SHA-256 checksum. The binaries are not committed; run `npm run fetch:sidecars` to download them again.

The first run takes a few minutes while the Rust dependencies compile.

### Recommended editor

[VS Code](https://code.visualstudio.com/). The repository lists the recommended extensions in `.vscode/extensions.json` (rust-analyzer, Tauri, ESLint, Prettier and Tailwind CSS IntelliSense), and VS Code offers to install them when you open the folder.

---

## Building and releasing

### Build the installers locally (Windows)

```bash
npm ci
npm run tauri build
```

The installers are written to `src-tauri/target/release/bundle/`:

- `nsis/YouTube Batch Downloader_<version>_x64-setup.exe`
- `msi/YouTube Batch Downloader_<version>_x64_en-US.msi`

### Build them in GitHub Actions

The [Release](.github/workflows/release.yml) workflow builds both installers on Windows:

- **Any branch:** Actions → Release → _Run workflow_. The installers are attached to the run as the `windows-installers` artifact.
- **A release:** update `version` in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, merge it, then push a matching tag (`git tag v1.0.0 && git push origin v1.0.0`). The workflow checks that the tag matches the version and creates a **draft** release with the installers and generated notes; review it and publish it.

### Bump the bundled yt-dlp or FFmpeg

The app updates yt-dlp on its own, but new installs start from the bundled version, so bump it before each release: set `YT_DLP_VERSION` in `scripts/fetch-sidecars.mjs` to the latest [yt-dlp release](https://github.com/yt-dlp/yt-dlp/releases) and run `npm run fetch:sidecars` (its checksum is read from the release). For FFmpeg, change `FFMPEG_VERSION` and the pinned `FFMPEG_SHA256` values, and update `src-tauri/licenses/THIRD-PARTY-NOTICES.txt`.

---

## Available scripts

| Command                  | Description                                     |
| ------------------------ | ----------------------------------------------- |
| `npm run tauri dev`      | Start the app in development mode.              |
| `npm run tauri build`    | Build the Windows installers (MSI and NSIS).    |
| `npm run check`          | Run typecheck, lint, format check and tests.    |
| `npm run typecheck`      | Check TypeScript types.                         |
| `npm test`               | Run the unit tests with Vitest.                 |
| `npm run lint`           | Lint the code with ESLint.                      |
| `npm run lint:fix`       | Automatically fix what ESLint can fix.          |
| `npm run format`         | Format the code with Prettier.                  |
| `npm run format:check`   | Check formatting without modifying files.       |
| `npm run fetch:sidecars` | Download the pinned yt-dlp and ffmpeg sidecars. |

In `src-tauri/`: `cargo fmt`, `cargo clippy --all-targets -- -D warnings` and `cargo test`.

---

## Project structure

```
.
├── src/                    # Frontend (React + TypeScript)
│   ├── app/                # App composition (root layout, About dialog)
│   ├── modules/
│   │   ├── search/         # Video search and results
│   │   ├── queue/          # Download queue and its persistence
│   │   ├── download/       # Download progress, states and errors
│   │   └── settings/       # Destination folder and download options
│   └── shared/             # Domain-agnostic components and utilities
├── src-tauri/              # Rust core (commands, yt-dlp processes, events)
│   ├── src/search/         # search_videos command and yt-dlp output parsing
│   ├── src/download/       # Download engine: queue, progress, cancellation and cleanup
│   ├── src/yt_dlp.rs       # Runs yt-dlp and classifies its errors
│   ├── src/yt_dlp/         # Keeps yt-dlp up to date in the app data folder
│   ├── src/explorer.rs     # Shows files and folders in the file manager
│   ├── licenses/           # License texts installed with the app
│   └── binaries/           # Downloaded sidecars (git-ignored)
├── scripts/                # Development scripts (sidecar download)
├── app-icon.svg            # Source of the app icons
└── .github/workflows/      # Continuous integration and installer builds
```

Each module groups its own components, hooks, store and types. A module may use `shared/`, but never reaches into another module's internals: it only imports what that module exports from its `index.ts`.

---

## Development conventions

### TypeScript

- `strict` mode enabled.
- No `any` (ESLint treats it as an error).
- Explicit interfaces.

### React

- Function components and hooks.
- Small components with a single responsibility.

### Code

- Avoid duplication.
- Descriptive names and short functions.
- Comments only when they add value.

### Git

- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
- One branch and one pull request per phase. CI must be green before merging.

### Guiding principle

> Favor simplicity, maintainability and real functionality over technical complexity or advanced features.

---

## Roadmap

Development follows complete vertical slices: each phase delivers functionality that can be tested end to end.

| Phase | Slices  | Scope                                                                 | Status  |
| ----- | ------- | --------------------------------------------------------------------- | ------- |
| 0     | —       | Foundations: Tauri, React, TypeScript, Tailwind, ESLint, Prettier, CI | ✅ Done |
| 1     | V1      | Working search                                                        | ✅ Done |
| 2     | V2 + V3 | Working queue and queue persistence                                   | ✅ Done |
| 3     | V4 + V5 | yt-dlp integration and queue processing                               | ✅ Done |
| 4     | V6      | Progress, states, errors, cancellation and session history            | ✅ Done |
| 5     | V7      | Settings: destination folder and quality                              | ✅ Done |
| 6     | V8      | UX improvements, installer and yt-dlp updates                         | ✅ Done |

---

## Testing strategy

Before a phase is considered done, the following cases are tested:

| Area      | Cases                                                                    |
| --------- | ------------------------------------------------------------------------ |
| Search    | Valid search, empty search, search with no results.                      |
| Queue     | Add, remove, clear, no duplicates, persistence across restarts.          |
| Downloads | Short video, long video, multiple videos.                                |
| Errors    | No internet, missing folder, full disk, invalid URL, cancelled download. |

---

## Disclaimer

This is a personal-use tool and is not affiliated with, sponsored or endorsed by YouTube or Google.

Users are solely responsible for how they use it. Only download content you own or have permission to download, and comply with the [YouTube Terms of Service](https://www.youtube.com/t/terms) and the copyright laws of your country.

---

## Third-party software

The installers bundle two programs that run as separate executables:

- [yt-dlp](https://github.com/yt-dlp/yt-dlp), under [The Unlicense](https://github.com/yt-dlp/yt-dlp/blob/master/LICENSE).
- [FFmpeg](https://ffmpeg.org/) 6.1.1 (static Windows build by [gyan.dev](https://www.gyan.dev/ffmpeg/builds/), via [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static)), under the [GNU GPL v3](src-tauri/licenses/FFmpeg-GPL-3.0.txt). Source code: [FFmpeg commit e38092ef93](https://github.com/FFmpeg/FFmpeg/commit/e38092ef93).

Their license texts and notices ([`src-tauri/licenses/`](src-tauri/licenses/)) are installed with the app, in its `licenses` folder, and can be opened from **About** → **Licenses**.

---

## License

Distributed under the [MIT](LICENSE) license.
