//! Video search backed by yt-dlp's `ytsearch` extractor, so no YouTube API key is needed.

mod error;
mod parser;

use serde::Serialize;
use tauri::AppHandle;

use crate::yt_dlp;
pub use error::SearchError;

const MAX_RESULTS: u8 = 20;
const MAX_QUERY_LENGTH: usize = 200;

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VideoSearchResult {
    pub id: String,
    pub title: String,
    pub channel: Option<String>,
    pub duration_seconds: Option<u64>,
    pub thumbnail_url: String,
    pub url: String,
}

#[tauri::command]
pub async fn search_videos(
    app: AppHandle,
    query: String,
) -> Result<Vec<VideoSearchResult>, SearchError> {
    let query = validate_query(&query)?;
    let search_term = format!("ytsearch{MAX_RESULTS}:{query}");
    let stdout = yt_dlp::run(
        &app,
        &["--flat-playlist", "--dump-single-json", &search_term],
    )
    .await?;
    parser::parse_search_results(&stdout)
}

fn validate_query(query: &str) -> Result<&str, SearchError> {
    let query = query.trim();
    if query.is_empty() {
        return Err(SearchError::EmptyQuery);
    }
    if query.chars().count() > MAX_QUERY_LENGTH {
        return Err(SearchError::QueryTooLong(MAX_QUERY_LENGTH));
    }
    Ok(query)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn query_is_trimmed() {
        assert_eq!(
            validate_query("  rust tutorial \n").unwrap(),
            "rust tutorial"
        );
    }

    #[test]
    fn blank_query_is_rejected() {
        assert!(matches!(
            validate_query("   "),
            Err(SearchError::EmptyQuery)
        ));
    }

    #[test]
    fn overly_long_query_is_rejected() {
        let query = "a".repeat(MAX_QUERY_LENGTH + 1);
        assert!(matches!(
            validate_query(&query),
            Err(SearchError::QueryTooLong(_))
        ));
    }
}
