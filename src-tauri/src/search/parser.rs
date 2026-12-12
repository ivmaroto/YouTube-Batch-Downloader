//! Maps yt-dlp's `--flat-playlist --dump-single-json` output to search results.

use serde::Deserialize;

use super::{SearchError, VideoSearchResult};

#[derive(Debug, Deserialize)]
struct RawSearchOutput {
    /// yt-dlp emits `null` for entries it failed to extract.
    #[serde(default)]
    entries: Vec<Option<RawEntry>>,
}

#[derive(Debug, Deserialize)]
struct RawEntry {
    id: Option<String>,
    title: Option<String>,
    channel: Option<String>,
    uploader: Option<String>,
    duration: Option<f64>,
}

pub fn parse_search_results(stdout: &str) -> Result<Vec<VideoSearchResult>, SearchError> {
    let output: RawSearchOutput = serde_json::from_str(stdout)
        .map_err(|error| SearchError::InvalidOutput(error.to_string()))?;

    Ok(output
        .entries
        .into_iter()
        .flatten()
        .filter_map(to_search_result)
        .collect())
}

fn to_search_result(entry: RawEntry) -> Option<VideoSearchResult> {
    let id = entry.id.filter(|id| !id.is_empty())?;
    let title = entry.title.filter(|title| !title.is_empty())?;

    Some(VideoSearchResult {
        // Built from the id: flat entries may point to /shorts/ URLs or carry signed thumbnails.
        url: format!("https://www.youtube.com/watch?v={id}"),
        thumbnail_url: format!("https://i.ytimg.com/vi/{id}/mqdefault.jpg"),
        channel: entry.channel.or(entry.uploader),
        duration_seconds: entry.duration.and_then(to_whole_seconds),
        title,
        id,
    })
}

fn to_whole_seconds(duration: f64) -> Option<u64> {
    (duration.is_finite() && duration > 0.0).then(|| duration.round() as u64)
}

#[cfg(test)]
mod tests {
    use super::*;

    const SAMPLE_OUTPUT: &str = r#"{
        "_type": "playlist",
        "id": "lofi",
        "title": "lofi",
        "entries": [
            {
                "_type": "url",
                "ie_key": "Youtube",
                "id": "jfKfPfyJRdk",
                "url": "https://www.youtube.com/watch?v=jfKfPfyJRdk",
                "title": "lofi hip hop radio",
                "channel": "Lofi Girl",
                "uploader": "Lofi Girl",
                "duration": null,
                "thumbnails": [{ "url": "https://i.ytimg.com/vi/jfKfPfyJRdk/hq720.jpg?sqp=abc" }]
            },
            {
                "_type": "url",
                "id": "dQw4w9WgXcQ",
                "title": "Some video",
                "uploader": "Some uploader",
                "duration": 212.6
            },
            { "_type": "url", "id": "missingTitle" },
            null
        ]
    }"#;

    #[test]
    fn maps_entries_to_results() {
        let results = parse_search_results(SAMPLE_OUTPUT).unwrap();

        assert_eq!(
            results,
            vec![
                VideoSearchResult {
                    id: "jfKfPfyJRdk".into(),
                    title: "lofi hip hop radio".into(),
                    channel: Some("Lofi Girl".into()),
                    duration_seconds: None,
                    thumbnail_url: "https://i.ytimg.com/vi/jfKfPfyJRdk/mqdefault.jpg".into(),
                    url: "https://www.youtube.com/watch?v=jfKfPfyJRdk".into(),
                },
                VideoSearchResult {
                    id: "dQw4w9WgXcQ".into(),
                    title: "Some video".into(),
                    channel: Some("Some uploader".into()),
                    duration_seconds: Some(213),
                    thumbnail_url: "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg".into(),
                    url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ".into(),
                },
            ]
        );
    }

    #[test]
    fn no_results_is_an_empty_list() {
        let output = r#"{ "_type": "playlist", "id": "zzzz", "entries": [] }"#;
        assert!(parse_search_results(output).unwrap().is_empty());
    }

    #[test]
    fn missing_entries_is_an_empty_list() {
        assert!(
            parse_search_results(r#"{ "_type": "playlist" }"#)
                .unwrap()
                .is_empty()
        );
    }

    #[test]
    fn invalid_json_is_an_error() {
        assert!(matches!(
            parse_search_results("not json"),
            Err(SearchError::InvalidOutput(_))
        ));
    }
}
