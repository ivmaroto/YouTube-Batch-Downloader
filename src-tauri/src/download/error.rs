use serde::{Serialize, Serializer, ser::SerializeStruct};

use crate::yt_dlp::YtDlpError;

#[derive(Debug, Clone, thiserror::Error)]
pub enum DownloadError {
    #[error("The queue is already being processed.")]
    AlreadyRunning,
    #[error("The destination folder is not available: {0}")]
    DestinationUnavailable(String),
    #[error("\"{0}\" is not a valid YouTube video id.")]
    InvalidVideoId(String),
    #[error(transparent)]
    YtDlp(#[from] YtDlpError),
}

impl DownloadError {
    /// Stable identifier the frontend uses to decide how to present the error.
    fn kind(&self) -> &'static str {
        match self {
            Self::AlreadyRunning => "alreadyRunning",
            Self::DestinationUnavailable(_) => "destinationUnavailable",
            Self::InvalidVideoId(_) => "invalidVideo",
            Self::YtDlp(YtDlpError::Unavailable(_)) => "engineUnavailable",
            Self::YtDlp(YtDlpError::Unreachable) => "offline",
            Self::YtDlp(YtDlpError::DiskFull) => "diskFull",
            Self::YtDlp(YtDlpError::VideoUnavailable(_)) => "videoUnavailable",
            Self::YtDlp(YtDlpError::Failed(_)) => "failed",
        }
    }
}

/// Serialized as `{ kind, message }`, the same shape as search errors.
impl Serialize for DownloadError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut state = serializer.serialize_struct("DownloadError", 2)?;
        state.serialize_field("kind", self.kind())?;
        state.serialize_field("message", &self.to_string())?;
        state.end()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn serializes_kind_and_message() {
        let json = serde_json::to_value(DownloadError::InvalidVideoId("abc".into())).unwrap();
        assert_eq!(json["kind"], "invalidVideo");
        assert_eq!(json["message"], "\"abc\" is not a valid YouTube video id.");
    }

    #[test]
    fn yt_dlp_errors_keep_their_meaning() {
        let kind = |error: YtDlpError| {
            serde_json::to_value(DownloadError::YtDlp(error)).unwrap()["kind"].clone()
        };
        assert_eq!(kind(YtDlpError::Unreachable), "offline");
        assert_eq!(kind(YtDlpError::DiskFull), "diskFull");
        assert_eq!(
            kind(YtDlpError::VideoUnavailable("Private video".into())),
            "videoUnavailable"
        );
    }
}
