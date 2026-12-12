// Downloads the pinned yt-dlp release into src-tauri/binaries/ as a Tauri sidecar.
// Runs automatically on `npm install` / `npm ci`. It is a no-op when the pinned
// version is already present, so it is safe to run repeatedly.

import { createHash } from "node:crypto";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const YT_DLP_VERSION = "2026.12.06";
const RELEASE_URL = `https://github.com/yt-dlp/yt-dlp/releases/download/${YT_DLP_VERSION}`;

/** Release asset for each Node platform/arch, with the Rust target triple Tauri expects. */
const ASSETS = {
  "win32-x64": { asset: "yt-dlp.exe", triple: "x86_64-pc-windows-msvc" },
  "linux-x64": { asset: "yt-dlp_linux", triple: "x86_64-unknown-linux-gnu" },
  "linux-arm64": { asset: "yt-dlp_linux_aarch64", triple: "aarch64-unknown-linux-gnu" },
  "darwin-x64": { asset: "yt-dlp_macos", triple: "x86_64-apple-darwin" },
  "darwin-arm64": { asset: "yt-dlp_macos", triple: "aarch64-apple-darwin" },
};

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

async function expectedChecksum(asset) {
  const sums = (await download(`${RELEASE_URL}/SHA2-256SUMS`)).toString("utf8");
  const line = sums.split("\n").find((entry) => entry.trim().endsWith(` ${asset}`));
  if (!line) {
    throw new Error(`No checksum published for ${asset}`);
  }
  return line.split(/\s+/)[0];
}

async function main() {
  const platformKey = `${process.platform}-${process.arch}`;
  const target = ASSETS[platformKey];
  if (!target) {
    throw new Error(`Unsupported platform: ${platformKey}`);
  }

  const extension = process.platform === "win32" ? ".exe" : "";
  const binaryPath = join(binariesDir, `yt-dlp-${target.triple}${extension}`);
  const versionFile = `${binaryPath}.version`;

  if ((await readInstalledVersion(versionFile)) === YT_DLP_VERSION) {
    console.log(`yt-dlp ${YT_DLP_VERSION} already present.`);
    return;
  }

  console.log(`Downloading yt-dlp ${YT_DLP_VERSION} (${target.asset})...`);
  const [binary, checksum] = await Promise.all([
    download(`${RELEASE_URL}/${target.asset}`),
    expectedChecksum(target.asset),
  ]);

  const actualChecksum = createHash("sha256").update(binary).digest("hex");
  if (actualChecksum !== checksum) {
    throw new Error(
      `Checksum mismatch for ${target.asset}: expected ${checksum}, got ${actualChecksum}`,
    );
  }

  await mkdir(binariesDir, { recursive: true });
  await writeFile(binaryPath, binary);
  await chmod(binaryPath, 0o755);
  await writeFile(versionFile, `${YT_DLP_VERSION}\n`);
  console.log(`yt-dlp saved to ${binaryPath}`);
}

main().catch((error) => {
  console.error(`Could not fetch yt-dlp: ${error.message}`);
  console.error("Check your internet connection and run `npm run fetch:yt-dlp` again.");
  process.exit(1);
});
