use serde::{Serialize, Serializer, ser::SerializeStruct};

use crate::yt_dlp::YtDlpError;

#[derive(Debug, thiserror::Error)]
pub enum SearchError {
    #[error("Type something to search for.")]
    EmptyQuery,
    #[error("The search text cannot be longer than {0} characters.")]
    QueryTooLong(usize),
    #[error(transparent)]
    YtDlp(#[from] YtDlpError),
    #[error("Unexpected search output: {0}")]
    InvalidOutput(String),
}

impl SearchError {
    /// Stable identifier the frontend uses to decide how to present the error.
    fn kind(&self) -> &'static str {
        match self {
            Self::EmptyQuery | Self::QueryTooLong(_) => "invalidQuery",
            Self::YtDlp(YtDlpError::Unavailable(_)) => "engineUnavailable",
            Self::YtDlp(YtDlpError::Unreachable) => "offline",
            Self::YtDlp(
                YtDlpError::Failed(_) | YtDlpError::DiskFull | YtDlpError::VideoUnavailable(_),
            )
            | Self::InvalidOutput(_) => "failed",
        }
    }
}

/// Serialized as `{ kind, message }` so the frontend receives a typed error.
impl Serialize for SearchError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        let mut state = serializer.serialize_struct("SearchError", 2)?;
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
        let json = serde_json::to_value(SearchError::YtDlp(YtDlpError::Unreachable)).unwrap();
        assert_eq!(json["kind"], "offline");
        assert_eq!(
            json["message"],
            "Could not connect to YouTube. Check your internet connection."
        );
    }
}
