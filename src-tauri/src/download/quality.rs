//! Video quality the user picks in the settings, translated into yt-dlp arguments.

use serde::Deserialize;

/// Mirrored in `src/modules/settings/types.ts`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub enum VideoQuality {
    /// Highest resolution YouTube offers, even if its codecs only fit in an MKV file.
    #[serde(rename = "best")]
    Best,
    #[serde(rename = "1080p")]
    Max1080p,
    #[serde(rename = "720p")]
    Max720p,
    #[serde(rename = "480p")]
    Max480p,
}

impl VideoQuality {
    /// Arguments that select the streams to download and the container of the merged file.
    pub fn yt_dlp_args(self) -> Vec<String> {
        match self.max_height() {
            // yt-dlp's default order already ranks by quality. MP4 is kept when the streams fit
            // in it; 4K and HDR streams usually use VP9/AV1 with Opus audio and need MKV.
            None => vec!["--merge-output-format".into(), "mp4/mkv".into()],
            // Best quality up to the limit, preferring MP4/M4A streams so the file plays everywhere.
            Some(height) => vec![
                "--format-sort".into(),
                format!("res:{height},ext:mp4:m4a"),
                "--merge-output-format".into(),
                "mp4".into(),
            ],
        }
    }

    fn max_height(self) -> Option<u32> {
        match self {
            Self::Best => None,
            Self::Max1080p => Some(1080),
            Self::Max720p => Some(720),
            Self::Max480p => Some(480),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn quality(value: &str) -> VideoQuality {
        serde_json::from_value(serde_json::json!(value)).unwrap()
    }

    #[test]
    fn parses_the_values_the_frontend_sends() {
        assert_eq!(quality("best"), VideoQuality::Best);
        assert_eq!(quality("1080p"), VideoQuality::Max1080p);
        assert_eq!(quality("720p"), VideoQuality::Max720p);
        assert_eq!(quality("480p"), VideoQuality::Max480p);
    }

    #[test]
    fn rejects_unknown_values() {
        assert!(serde_json::from_value::<VideoQuality>(serde_json::json!("4k")).is_err());
    }

    #[test]
    fn limited_qualities_cap_the_resolution_and_produce_mp4() {
        assert_eq!(
            VideoQuality::Max720p.yt_dlp_args(),
            [
                "--format-sort",
                "res:720,ext:mp4:m4a",
                "--merge-output-format",
                "mp4"
            ]
        );
    }

    #[test]
    fn best_quality_has_no_limit_and_falls_back_to_mkv() {
        assert_eq!(
            VideoQuality::Best.yt_dlp_args(),
            ["--merge-output-format", "mp4/mkv"]
        );
    }
}
