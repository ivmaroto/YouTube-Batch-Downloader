use std::fmt;

use super::DownloadError;

const VIDEO_ID_LENGTH: usize = 11;

/// A validated YouTube video id.
///
/// Downloads are always started from an id, never from a URL sent by the frontend, so yt-dlp
/// can only ever receive a well-formed `youtube.com/watch` URL.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VideoId(String);

impl VideoId {
    pub fn parse(value: &str) -> Result<Self, DownloadError> {
        let is_valid = value.len() == VIDEO_ID_LENGTH
            && value
                .chars()
                .all(|char| char.is_ascii_alphanumeric() || char == '-' || char == '_');

        if is_valid {
            Ok(Self(value.to_owned()))
        } else {
            Err(DownloadError::InvalidVideoId(value.to_owned()))
        }
    }

    pub fn watch_url(&self) -> String {
        format!("https://www.youtube.com/watch?v={}", self.0)
    }
}

impl fmt::Display for VideoId {
    fn fmt(&self, formatter: &mut fmt::Formatter<'_>) -> fmt::Result {
        formatter.write_str(&self.0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_a_regular_id() {
        let id = VideoId::parse("dQw4w9WgXcQ").unwrap();
        assert_eq!(
            id.watch_url(),
            "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
        );
    }

    #[test]
    fn accepts_dashes_and_underscores() {
        assert!(VideoId::parse("a-b_c-d_e-f").is_ok());
    }

    #[test]
    fn rejects_wrong_lengths() {
        assert!(VideoId::parse("").is_err());
        assert!(VideoId::parse("dQw4w9WgXc").is_err());
        assert!(VideoId::parse("dQw4w9WgXcQQ").is_err());
    }

    #[test]
    fn rejects_urls_and_command_line_options() {
        assert!(VideoId::parse("--exec=calc").is_err());
        assert!(VideoId::parse("https://evil").is_err());
        assert!(VideoId::parse("dQw4w9WgXc&").is_err());
    }
}
