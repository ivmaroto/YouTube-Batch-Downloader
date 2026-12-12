# YouTube Batch Downloader

Aplicación de escritorio para Windows que permite buscar vídeos de YouTube, añadirlos a una cola y descargarlos todos con una sola acción.

## Stack

| Capa         | Tecnología                                        |
| ------------ | ------------------------------------------------- |
| Escritorio   | Tauri 2 (Rust)                                    |
| Interfaz     | React 19 + TypeScript (strict) + Vite             |
| Estilos      | Tailwind CSS 4                                    |
| Estado       | Zustand                                           |
| Descargas    | yt-dlp + ffmpeg (sidecars empaquetados)           |
| Persistencia | JSON local en el directorio de datos de la app    |
| Calidad      | ESLint, Prettier, rustfmt, Clippy, GitHub Actions |

## Requisitos de desarrollo

- Node.js 22 o superior.
- Rust estable (`rustup`).
- Windows: Microsoft C++ Build Tools y WebView2 (incluido en Windows 11).
- Más detalle en los [prerrequisitos de Tauri](https://v2.tauri.app/start/prerequisites/).

## Comandos

```bash
npm install          # instala dependencias
npm run tauri dev    # arranca la app en modo desarrollo
npm run tauri build  # genera los instaladores (MSI y NSIS)

npm run check        # typecheck + lint + formato
npm run lint:fix     # corrige lo que ESLint pueda arreglar solo
npm run format       # formatea con Prettier
```

En `src-tauri/`: `cargo fmt` y `cargo clippy --all-targets -- -D warnings`.

## Estructura

```
src/
├── app/              # Composición de la aplicación (layout raíz)
├── modules/
│   ├── search/       # Búsqueda de vídeos y resultados
│   ├── queue/        # Cola de descarga y su persistencia
│   ├── download/     # Progreso, estados y errores de descarga
│   └── settings/     # Carpeta destino y opciones de descarga
└── shared/           # Componentes y utilidades sin dominio propio

src-tauri/
└── src/              # Núcleo en Rust: comandos, procesos yt-dlp y eventos
```

Cada módulo agrupa sus componentes, hooks, store y tipos. Un módulo puede usar `shared/`, pero no importa el interior de otro módulo: solo lo que este exporte en su `index.ts`.

### Reparto de responsabilidades

- **Rust** gestiona todo lo que es proceso o sistema: ejecutar yt-dlp, leer su progreso, cancelar, limitar descargas simultáneas y acceder a disco. Así la interfaz nunca se bloquea, incluso con colas de más de 100 vídeos.
- **React** solo pinta estado y envía intenciones del usuario mediante comandos de Tauri; el progreso llega como eventos.

## Licencia

[MIT](LICENSE)
