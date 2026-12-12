mod download;
mod search;
mod yt_dlp;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .manage(download::DownloadEngine::default())
        .invoke_handler(tauri::generate_handler![
            search::search_videos,
            download::process_queue
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
