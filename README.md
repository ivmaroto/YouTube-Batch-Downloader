# YouTube Batch Downloader

[![CI](https://github.com/ivmaroto/YouTube-Batch-Downloader/actions/workflows/ci.yml/badge.svg)](https://github.com/ivmaroto/YouTube-Batch-Downloader/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Aplicación de escritorio para Windows que permite buscar vídeos de YouTube, añadirlos a una cola de descarga y procesarlos todos con una única acción.

Pensada para uso personal: no requiere cuenta de Google ni configuración previa. Un usuario no técnico puede usarla nada más instalarla.

> **Estado:** en desarrollo. Ver [Hoja de ruta](#hoja-de-ruta).

---

## Índice

- [Funcionalidades](#funcionalidades)
- [Requisitos no funcionales](#requisitos-no-funcionales)
- [Stack tecnológico](#stack-tecnológico)
- [Arquitectura](#arquitectura)
- [Instalación para desarrollo](#instalación-para-desarrollo)
- [Scripts disponibles](#scripts-disponibles)
- [Estructura del proyecto](#estructura-del-proyecto)
- [Convenciones de desarrollo](#convenciones-de-desarrollo)
- [Hoja de ruta](#hoja-de-ruta)
- [Estrategia de testing](#estrategia-de-testing)
- [Aviso legal](#aviso-legal)
- [Licencia](#licencia)

---

## Funcionalidades

### Incluidas en el MVP

- Búsqueda de vídeos por texto.
- Visualización de resultados.
- Añadir vídeos a una cola de descarga.
- Eliminar vídeos de la cola.
- Vaciar la cola completa.
- Seleccionar la carpeta de destino.
- Procesar la cola de descarga.
- Mostrar el progreso de cada descarga.
- Mostrar errores de descarga.
- Historial de descargas de la sesión.

### Fuera del alcance

- Inicio de sesión con Google.
- Gestión de suscripciones.
- Descarga de playlists o canales completos.
- Descarga en MP3.
- Programación de descargas.
- Sistema de usuarios.
- Sincronización en la nube.

### Pantalla principal

```
-------------------------------------------------
Buscar vídeo
[___________________] [Buscar]
-------------------------------------------------
Resultados
[+] Vídeo 1
[+] Vídeo 2
[+] Vídeo 3
-------------------------------------------------
Cola de descarga
Vídeo A
Vídeo B
Vídeo C
[Eliminar]  [Vaciar cola]
-------------------------------------------------
[Procesar cola]
-------------------------------------------------
Estado
Vídeo A - 100%
Vídeo B - 40%
Vídeo C - Pendiente
-------------------------------------------------
```

---

## Requisitos no funcionales

| Área                   | Requisito                                                              |
| ---------------------- | ---------------------------------------------------------------------- |
| Plataforma             | Windows 11 (posible soporte futuro para Linux).                        |
| Rendimiento            | Colas de al menos 100 vídeos sin bloquear la interfaz.                 |
| Experiencia de usuario | Interfaz simple, moderna y limpia. Menos de tres clics para descargar. |

---

## Stack tecnológico

| Capa                 | Tecnología                                          |
| -------------------- | --------------------------------------------------- |
| Escritorio           | [Tauri 2](https://v2.tauri.app/) (Rust)             |
| Frontend             | React 19 + TypeScript (strict) + Vite               |
| Estilos              | Tailwind CSS 4                                      |
| Gestión de estado    | Zustand                                             |
| Descargas            | [yt-dlp](https://github.com/yt-dlp/yt-dlp) + ffmpeg |
| Persistencia local   | JSON en el directorio de datos de la aplicación     |
| Calidad de código    | ESLint, Prettier, rustfmt, Clippy                   |
| Integración continua | GitHub Actions                                      |

---

## Arquitectura

La interfaz se divide en cuatro módulos, cada uno con una única responsabilidad:

```
UI
│
├── Search Module     → búsqueda y presentación de resultados
├── Queue Module      → añadir y eliminar elementos, persistencia de la cola
├── Download Module   → comunicación con yt-dlp, progreso y errores
└── Settings Module   → carpeta de destino y configuración de descargas
```

### Flujo principal

```
Buscar vídeo → Resultados → Añadir a cola → Procesar cola → Descarga → Completado
```

### Reparto de responsabilidades

- **Rust (núcleo):** todo lo que es proceso o sistema. Ejecuta yt-dlp, interpreta su progreso, cancela descargas, limita las descargas simultáneas y accede a disco. Así la interfaz nunca se bloquea, incluso con colas de más de 100 vídeos.
- **React (interfaz):** solo muestra el estado y envía las acciones del usuario mediante comandos de Tauri. El progreso llega como eventos.

### Decisiones técnicas

- **Búsqueda sin API key:** se usa `yt-dlp "ytsearch20:texto"`, así que no hace falta la YouTube Data API ni hay cuotas.
- **yt-dlp y ffmpeg empaquetados** con la aplicación como _sidecars_. ffmpeg es necesario para unir vídeo y audio en calidades superiores a 720p.
- **Persistencia en JSON** local, sin base de datos.

---

## Instalación para desarrollo

### Requisitos previos

- [Node.js](https://nodejs.org/) 22 o superior.
- [Rust](https://rustup.rs/) estable.
- Windows: [Build Tools de Visual Studio](https://visualstudio.microsoft.com/visual-cpp-build-tools/) con la carga de trabajo _Desarrollo para el escritorio con C++_. WebView2 ya viene incluido en Windows 11.

Más detalle en los [prerrequisitos de Tauri](https://v2.tauri.app/start/prerequisites/).

### Pasos

```bash
git clone https://github.com/ivmaroto/YouTube-Batch-Downloader.git
cd YouTube-Batch-Downloader
npm install
npm run tauri dev
```

La primera ejecución tarda unos minutos mientras se compilan las dependencias de Rust.

### Editor recomendado

[VS Code](https://code.visualstudio.com/). El repositorio incluye en `.vscode/extensions.json` las extensiones recomendadas (rust-analyzer, Tauri, ESLint, Prettier y Tailwind CSS IntelliSense), y VS Code las propone al abrir la carpeta.

---

## Scripts disponibles

| Comando                | Descripción                                           |
| ---------------------- | ----------------------------------------------------- |
| `npm run tauri dev`    | Arranca la aplicación en modo desarrollo.             |
| `npm run tauri build`  | Genera los instaladores para Windows (MSI y NSIS).    |
| `npm run check`        | Ejecuta typecheck, lint y comprobación de formato.    |
| `npm run typecheck`    | Comprueba los tipos de TypeScript.                    |
| `npm run lint`         | Analiza el código con ESLint.                         |
| `npm run lint:fix`     | Corrige automáticamente lo que ESLint pueda arreglar. |
| `npm run format`       | Formatea el código con Prettier.                      |
| `npm run format:check` | Comprueba el formato sin modificar archivos.          |

En `src-tauri/`: `cargo fmt` y `cargo clippy --all-targets -- -D warnings`.

---

## Estructura del proyecto

```
.
├── src/                    # Frontend (React + TypeScript)
│   ├── app/                # Composición de la aplicación (layout raíz)
│   ├── modules/
│   │   ├── search/         # Búsqueda de vídeos y resultados
│   │   ├── queue/          # Cola de descarga y su persistencia
│   │   ├── download/       # Progreso, estados y errores de descarga
│   │   └── settings/       # Carpeta de destino y opciones de descarga
│   └── shared/             # Componentes y utilidades sin dominio propio
├── src-tauri/              # Núcleo en Rust (comandos, procesos yt-dlp, eventos)
└── .github/workflows/      # Integración continua
```

Cada módulo agrupa sus componentes, hooks, store y tipos. Un módulo puede usar `shared/`, pero no importa el interior de otro módulo: solo lo que este exporta en su `index.ts`.

---

## Convenciones de desarrollo

### TypeScript

- Modo `strict` activado.
- Sin `any` (ESLint lo trata como error).
- Interfaces explícitas.

### React

- Componentes funcionales y hooks.
- Componentes pequeños, con una única responsabilidad.

### Código

- Evitar duplicidad.
- Nombres descriptivos y funciones cortas.
- Comentarios solo cuando aporten valor.

### Git

- Mensajes de commit según [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/).
- Una rama y una pull request por fase. El CI debe estar en verde antes de mergear.

### Principio rector

> Priorizar simplicidad, mantenibilidad y funcionalidad real frente a complejidad técnica o funcionalidades avanzadas.

---

## Hoja de ruta

El desarrollo se hace por verticales completas: cada fase entrega funcionalidad que se puede probar de principio a fin.

| Fase | Verticales | Contenido                                                             | Estado        |
| ---- | ---------- | --------------------------------------------------------------------- | ------------- |
| 0    | —          | Fundaciones: Tauri, React, TypeScript, Tailwind, ESLint, Prettier, CI | ✅ Completada |
| 1    | V1         | Buscador funcional                                                    | ⏳ Pendiente  |
| 2    | V2 + V3    | Cola funcional y persistencia de la cola                              | ⏳ Pendiente  |
| 3    | V4 + V5    | Integración de yt-dlp y procesado de la cola                          | ⏳ Pendiente  |
| 4    | V6         | Progreso, estados, errores, cancelación e historial de la sesión      | ⏳ Pendiente  |
| 5    | V7         | Configuración: carpeta de destino y calidad                           | ⏳ Pendiente  |
| 6    | V8         | Mejoras de UX, instalador y actualización de yt-dlp                   | ⏳ Pendiente  |

---

## Estrategia de testing

Antes de dar una fase por terminada se prueban los siguientes casos:

| Área      | Casos                                                                             |
| --------- | --------------------------------------------------------------------------------- |
| Búsquedas | Búsqueda válida, búsqueda vacía, búsqueda sin resultados.                         |
| Cola      | Añadir, eliminar, vaciar.                                                         |
| Descargas | Vídeo corto, vídeo largo, varios vídeos.                                          |
| Errores   | Sin conexión, carpeta inexistente, disco lleno, URL inválida, descarga cancelada. |

---

## Aviso legal

Este proyecto es una herramienta de uso personal y no está afiliado, patrocinado ni respaldado por YouTube ni por Google.

El usuario es el único responsable de cómo la utiliza. Descarga solo contenido del que tengas los derechos o permiso para hacerlo, y respeta los [Términos del Servicio de YouTube](https://www.youtube.com/t/terms) y la legislación de propiedad intelectual de tu país.

---

## Licencia

Distribuido bajo la licencia [MIT](LICENSE).
