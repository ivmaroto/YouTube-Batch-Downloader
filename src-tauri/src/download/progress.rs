//! Machine-readable progress lines printed by yt-dlp through `--progress-template`.

use serde::Serialize;

const DOWNLOAD_MARKER: &str = "[ytbd:progress] ";
const POSTPROCESS_MARKER: &str = "[ytbd:postprocess] ";
const SEPARATOR: char = '|';

/// Moves the finished file into the destination folder. It is instant, so it is not reported.
const MOVE_FILES_POSTPROCESSOR: &str = "MoveFiles";

/// Fields printed for every download progress report, in this order. yt-dlp prints `NA` for
/// the ones it does not know yet.
const DOWNLOAD_FIELDS: [&str; 7] = [
    "progress.status",
    "progress.downloaded_bytes",
    "progress.total_bytes",
    "progress.total_bytes_estimate",
    "progress.speed",
    "progress.eta",
    "info.vcodec",
];

/// Arguments that make yt-dlp report progress as lines [`parse_line`] understands.
pub fn yt_dlp_args() -> Vec<String> {
    let download_template = DOWNLOAD_FIELDS
        .map(|field| format!("%({field})s"))
        .join(&SEPARATOR.to_string());
    vec![
        // `--print` implies `--quiet`, which would otherwise hide the progress.
        "--progress".to_owned(),
        "--newline".to_owned(),
        // Enough to look live without flooding the frontend with events.
        "--progress-delta".to_owned(),
        "0.5".to_owned(),
        "--progress-template".to_owned(),
        format!("download:{DOWNLOAD_MARKER}{download_template}"),
        "--progress-template".to_owned(),
        format!(
            "postprocess:{POSTPROCESS_MARKER}%(progress.status)s{SEPARATOR}%(progress.postprocessor)s"
        ),
    ]
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    /// Videos above 720p are downloaded as two streams that ffmpeg merges afterwards.
    pub stream: Stream,
    /// `None` when YouTube does not report the size, as with some live recordings.
    pub percent: Option<f64>,
    pub bytes_per_second: Option<f64>,
    pub eta_seconds: Option<u64>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum Stream {
    Video,
    Audio,
}

#[derive(Debug, Clone, PartialEq)]
pub enum ProgressUpdate {
    Downloading(DownloadProgress),
    /// ffmpeg is merging or fixing the downloaded streams.
    Processing,
}

/// Parses a line of yt-dlp output, or returns `None` if it is not a progress line.
pub fn parse_line(line: &str) -> Option<ProgressUpdate> {
    let line = line.trim_end();
    if let Some(fields) = line.strip_prefix(DOWNLOAD_MARKER) {
        return parse_download(fields).map(ProgressUpdate::Downloading);
    }
    let (status, postprocessor) = line
        .strip_prefix(POSTPROCESS_MARKER)?
        .split_once(SEPARATOR)?;
    (status == "started" && postprocessor != MOVE_FILES_POSTPROCESSOR)
        .then_some(ProgressUpdate::Processing)
}

fn parse_download(fields: &str) -> Option<DownloadProgress> {
    let fields: Vec<&str> = fields.split(SEPARATOR).collect();
    let [
        status,
        downloaded,
        total,
        total_estimate,
        speed,
        eta,
        vcodec,
    ] = fields[..]
    else {
        return None;
    };

    let total = number(total).or_else(|| number(total_estimate));
    let percent = if status == "finished" {
        Some(100.0)
    } else {
        number(downloaded)
            .zip(total.filter(|total| *total > 0.0))
            .map(|(downloaded, total)| round_to_tenth((downloaded / total * 100.0).min(100.0)))
    };

    Some(DownloadProgress {
        stream: if vcodec == "none" {
            Stream::Audio
        } else {
            Stream::Video
        },
        percent,
        bytes_per_second: number(speed),
        // ETAs are whole seconds; the cast saturates on absurd values.
        eta_seconds: number(eta).map(|eta| eta.round() as u64),
    })
}

/// yt-dlp prints `NA` for unknown values.
fn number(field: &str) -> Option<f64> {
    field
        .parse::<f64>()
        .ok()
        .filter(|value| value.is_finite() && *value >= 0.0)
}

fn round_to_tenth(value: f64) -> f64 {
    (value * 10.0).round() / 10.0
}

#[cfg(test)]
mod tests {
    use super::*;

    fn download(line: &str) -> DownloadProgress {
        match parse_line(line) {
            Some(ProgressUpdate::Downloading(progress)) => progress,
            other => panic!("unexpected parse result: {other:?}"),
        }
    }

    #[test]
    fn computes_the_percentage_speed_and_eta() {
        let progress =
            download("[ytbd:progress] downloading|2500|10000|NA|1048576.5|42|avc1.640028\r\n");
        assert_eq!(
            progress,
            DownloadProgress {
                stream: Stream::Video,
                percent: Some(25.0),
                bytes_per_second: Some(1_048_576.5),
                eta_seconds: Some(42),
            }
        );
    }

    #[test]
    fn falls_back_to_the_estimated_size() {
        let progress = download("[ytbd:progress] downloading|1|3|NA|NA|NA|NA");
        assert_eq!(progress.percent, Some(33.3));

        let progress = download("[ytbd:progress] downloading|1|NA|4|NA|NA|NA");
        assert_eq!(progress.percent, Some(25.0));
    }

    #[test]
    fn unknown_values_stay_unknown() {
        let progress = download("[ytbd:progress] downloading|1024|NA|NA|NA|NA|NA");
        assert_eq!(progress.percent, None);
        assert_eq!(progress.bytes_per_second, None);
        assert_eq!(progress.eta_seconds, None);
    }

    #[test]
    fn a_finished_stream_is_complete_even_without_a_size() {
        let progress = download("[ytbd:progress] finished|5000|NA|NA|NA|NA|none");
        assert_eq!(progress.percent, Some(100.0));
        assert_eq!(progress.stream, Stream::Audio);
    }

    #[test]
    fn merging_is_reported_as_processing() {
        assert_eq!(
            parse_line("[ytbd:postprocess] started|Merger"),
            Some(ProgressUpdate::Processing)
        );
        assert_eq!(parse_line("[ytbd:postprocess] finished|Merger"), None);
        assert_eq!(parse_line("[ytbd:postprocess] started|MoveFiles"), None);
    }

    #[test]
    fn ignores_other_and_malformed_lines() {
        assert_eq!(parse_line("[ytbd:file] C:\\video.mp4"), None);
        assert_eq!(parse_line("[ytbd:progress] downloading|1|2"), None);
        assert_eq!(parse_line("[download] 42.0% of 10MiB"), None);
    }

    #[test]
    fn the_template_prints_every_field_in_order() {
        let args = yt_dlp_args();
        let template = args
            .iter()
            .find(|arg| arg.starts_with("download:"))
            .unwrap();
        assert_eq!(
            template,
            "download:[ytbd:progress] %(progress.status)s|%(progress.downloaded_bytes)s|\
             %(progress.total_bytes)s|%(progress.total_bytes_estimate)s|%(progress.speed)s|\
             %(progress.eta)s|%(info.vcodec)s"
        );
    }
}
