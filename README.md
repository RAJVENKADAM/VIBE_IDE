=======
# VIBE_IDE

VIBE-IDE — A Visual Intent Build Engine that transforms structured natural language into real code.

A modern IDE for the VIBE language, built with Electron, Vite, and React. Features project management, file explorer, Monaco editor integration, and VIBE language parsing/generation.

![Logo](electron/assets/logoSVG.svg)

## Features
- VIBE language parser, AST builder, HTML/Python code generator
- Monaco Editor integration for syntax highlighting
- File explorer with recursive scanning
- Project initialization with VIBE templates
- Cross-platform desktop app (Electron)

## Tech Stack
- **Frontend**: React 19, Vite 8, Monaco Editor, Lucide React icons
- **Desktop**: Electron 41
- **Core**: Custom VIBE parser/tokenizer/AST/generator
- **Dev Tools**: concurrently, wait-on

## Quick Start

### Prerequisites
- Node.js 20+

### Installation
```bash
npm install
```

### Development
```bash
npm run dev
```
Opens Vite dev server + Electron window.

### Production Build & Run
```bash
npm run start  # Runs packaged Electron app
```

## Project Structure
```
.
├── electron/          # Electron main process, preload
├── src/               # React app + VIBE core (parser, generator)
├── index.html         # Vite entry
├── package.json       # Scripts & deps
├── vite.config.js     # Vite config
└── LICENSE            # ISC
```

## Usage
1. Run `npm run dev`
2. Use "Open Project" to select folder
3. IDE initializes `VIBE/app.vibe` template
4. Edit VIBE code → Generate HTML/Python

## Scripts
- `npm run dev` - Dev mode (Vite + Electron)
- `npm run start` - Production Electron app

## License
ISC

Built with ❤️ for VIBE language development.
>>>>>>> ce81e8c11c15e3ccfa7aa59d3133213e6f58826e

=======
# VIBE_IDE
VIBE-IDE — A Visual Intent Build Engine that transforms structured natural language into real code.
>>>>>>> ce81e8c11c15e3ccfa7aa59d3133213e6f58826e
