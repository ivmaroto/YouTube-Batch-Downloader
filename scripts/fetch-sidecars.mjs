// Downloads the pinned yt-dlp and ffmpeg releases into src-tauri/binaries/ as Tauri sidecars.
// Runs automatically on `npm install` / `npm ci`. Each binary is verified against its SHA-256
// checksum, and a sidecar whose pinned version is already present is skipped, so it is safe to
// run repeatedly.

import { createHash } from "node:crypto";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

/** Rust target triple Tauri expects in the file name of each sidecar. */
const TARGET_TRIPLES = {
  "win32-x64": "x86_64-pc-windows-msvc",
  "linux-x64": "x86_64-unknown-linux-gnu",
  "linux-arm64": "aarch64-unknown-linux-gnu",
  "darwin-x64": "x86_64-apple-darwin",
  "darwin-arm64": "aarch64-apple-darwin",
};

const YT_DLP_VERSION = "2026.12.06";
const YT_DLP_RELEASE_URL = `https://github.com/yt-dlp/yt-dlp/releases/download/${YT_DLP_VERSION}`;
const YT_DLP_ASSETS = {
  "win32-x64": "yt-dlp.exe",
  "linux-x64": "yt-dlp_linux",
  "linux-arm64": "yt-dlp_linux_aarch64",
  "darwin-x64": "yt-dlp_macos",
  "darwin-arm64": "yt-dlp_macos",
};

// Static ffmpeg builds published by https://github.com/eugeneware/ffmpeg-static.
// That release ships no checksum file, so the SHA-256 of each gzipped asset is pinned here.
const FFMPEG_VERSION = "b6.1.1";
const FFMPEG_RELEASE_URL = `https://github.com/eugeneware/ffmpeg-static/releases/download/${FFMPEG_VERSION}`;
const FFMPEG_SHA256 = {
  "win32-x64": "8883a3dffbd0a16cf4ef95206ea05283f78908dbfb118f73c83f4951dcc06d77",
  "linux-x64": "bfe8a8fc511530457b528c48d77b5737527b504a3797a9bc4866aeca69c2dffa",
  "linux-arm64": "754a678672298bc68156adff58aa7385a592c2b30b1d0ae8750c45c915c4bac0",
  "darwin-x64": "929b375c1182d956c51f7ac25e0b2b0411fb01f6f407aa15c9758efeb4242106",
  "darwin-arm64": "8923876afa8db5585022d7860ec7e589af192f441c56793971276d450ed3bbfa",
};

/**
 * Each sidecar knows how to locate, verify and unpack its binary for a platform.
 * `name` must match the `externalBin` entries in src-tauri/tauri.conf.json.
 */
const SIDECARS = [
  {
    name: "yt-dlp",
    version: YT_DLP_VERSION,
    url: (platform) => `${YT_DLP_RELEASE_URL}/${YT_DLP_ASSETS[platform]}`,
    sha256: (platform) => publishedYtDlpChecksum(YT_DLP_ASSETS[platform]),
    unpack: (data) => data,
  },
  {
    name: "ffmpeg",
    version: FFMPEG_VERSION,
    url: (platform) => `${FFMPEG_RELEASE_URL}/ffmpeg-${platform}.gz`,
    sha256: (platform) => Promise.resolve(FFMPEG_SHA256[platform]),
    unpack: (data) => gunzipSync(data),
  },
];

const binariesDir = join(dirname(fileURLToPath(import.meta.url)), "..", "src-tauri", "binaries");

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`GET ${url} failed with HTTP ${response.status}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function readInstalledVersion(versionFile) {
  try {
    return (await readFile(versionFile, "utf8")).trim();
  } catch {
    return null;
  }
}

async function publishedYtDlpChecksum(asset) {
  const sums = (await download(`${YT_DLP_RELEASE_URL}/SHA2-256SUMS`)).toString("utf8");
  const line = sums.split("\n").find((entry) => entry.trim().endsWith(` ${asset}`));
  if (!line) {
    throw new Error(`No checksum published for ${asset}`);
  }
  return line.split(/\s+/)[0];
}

async function fetchSidecar(sidecar, platform) {
  const extension = process.platform === "win32" ? ".exe" : "";
  const binaryPath = join(binariesDir, `${sidecar.name}-${TARGET_TRIPLES[platform]}${extension}`);
  const versionFile = `${binaryPath}.version`;

  if ((await readInstalledVersion(versionFile)) === sidecar.version) {
    console.log(`${sidecar.name} ${sidecar.version} already present.`);
    return;
  }

  console.log(`Downloading ${sidecar.name} ${sidecar.version}...`);
  const url = sidecar.url(platform);
  const [data, expectedChecksum] = await Promise.all([download(url), sidecar.sha256(platform)]);

  const actualChecksum = createHash("sha256").update(data).digest("hex");
  if (actualChecksum !== expectedChecksum) {
    throw new Error(
      `Checksum mismatch for ${url}: expected ${expectedChecksum}, got ${actualChecksum}`,
    );
  }

  await writeFile(binaryPath, sidecar.unpack(data));
  await chmod(binaryPath, 0o755);
  await writeFile(versionFile, `${sidecar.version}\n`);
  console.log(`${sidecar.name} saved to ${binaryPath}`);
}

async function main() {
  const platform = `${process.platform}-${process.arch}`;
  if (!(platform in TARGET_TRIPLES)) {
    throw new Error(`Unsupported platform: ${platform}`);
  }

  await mkdir(binariesDir, { recursive: true });
  for (const sidecar of SIDECARS) {
    await fetchSidecar(sidecar, platform);
  }
}

main().catch((error) => {
  console.error(`Could not fetch the sidecar binaries: ${error.message}`);
  console.error("Check your internet connection and run `npm run fetch:sidecars` again.");
  process.exit(1);
});
