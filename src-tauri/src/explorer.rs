//! Shows downloaded files and folders in the system file manager.
//!
//! Exposed as narrow commands instead of the opener plugin's generic `open_path`, so the
//! frontend can only reveal what it asks for and can never launch an executable.

use std::path::{Path, PathBuf};

use serde::{Serialize, Serializer};
use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

#[derive(Debug, thiserror::Error)]
pub enum ExplorerError {
    #[error("{0} no longer exists.")]
    NotFound(String),
    #[error("The file manager could not be opened: {0}")]
    Failed(String),
}

/// Serialized as its message: the frontend only shows it.
impl Serialize for ExplorerError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.collect_str(self)
    }
}

/// Opens a folder in the file manager.
#[tauri::command]
pub fn open_folder(app: AppHandle, path: PathBuf) -> Result<(), ExplorerError> {
    ensure_exists(&path, Path::is_dir)?;
    app.opener()
        .open_path(path.to_string_lossy(), None::<&str>)
        .map_err(|error| ExplorerError::Failed(error.to_string()))
}

/// Opens the folder that contains a file, with the file selected.
#[tauri::command]
pub fn reveal_file(app: AppHandle, path: PathBuf) -> Result<(), ExplorerError> {
    ensure_exists(&path, Path::is_file)?;
    app.opener()
        .reveal_item_in_dir(&path)
        .map_err(|error| ExplorerError::Failed(error.to_string()))
}

fn ensure_exists(path: &Path, is_expected_kind: fn(&Path) -> bool) -> Result<(), ExplorerError> {
    // A relative path would depend on the folder the app was started from.
    if path.is_absolute() && is_expected_kind(path) {
        Ok(())
    } else {
        Err(ExplorerError::NotFound(path.display().to_string()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn relative_paths_are_rejected() {
        assert!(ensure_exists(Path::new("."), Path::is_dir).is_err());
    }

    #[test]
    fn a_folder_is_not_accepted_as_a_file() {
        let folder = std::env::temp_dir();
        assert!(ensure_exists(&folder, Path::is_dir).is_ok());
        assert!(ensure_exists(&folder, Path::is_file).is_err());
    }

    #[test]
    fn missing_paths_are_reported_as_not_found() {
        let missing = std::env::temp_dir().join("ytbd-surely-missing-folder");
        assert!(matches!(
            ensure_exists(&missing, Path::is_dir),
            Err(ExplorerError::NotFound(_))
        ));
    }
}
