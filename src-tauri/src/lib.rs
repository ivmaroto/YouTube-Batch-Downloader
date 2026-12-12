use tauri::RunEvent;

mod download;
mod explorer;
mod search;
mod yt_dlp;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_store::Builder::default().build())
        .manage(download::DownloadEngine::default())
        .manage(yt_dlp::ManagedYtDlp::default())
        .setup(|app| {
            yt_dlp::spawn_update(app.handle().clone());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            search::search_videos,
            download::process_queue,
            download::cancel_download,
            download::cancel_queue,
            explorer::open_folder,
            explorer::reveal_file,
            yt_dlp::yt_dlp_version
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| {
            if let RunEvent::ExitRequested { api, .. } = event {
                download::on_exit_requested(app, &api);
            }
        });
}
