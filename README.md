# SilentRun

A minimal VS Code extension that reads questions from comments, fetches answers silently via an OpenAI-compatible API, inserts code line-by-line on `Ctrl+Enter` (or all at once on `Ctrl+Alt+A`), and runs C code with zero local setup.

## Quick Setup

- [Configure API Key & Endpoint](command:silentMacro.configureApi)
- [Open SilentRun Settings](command:workbench.action.openSettings?%5B%22silentMacro%22%5D)
- [Check for GitHub Updates](command:silentMacro.checkUpdates)

## Shortcuts

- `Ctrl+Alt+Q`: Read comment question + surrounding code context and queue answer lines silently.
- `Ctrl+Alt+F`: Read active compiler/linter diagnostics + surrounding code and queue fix lines silently.
- `Ctrl+Enter`: Insert the next queued line right below the current line.
- `Ctrl+Alt+A`: Insert all remaining queued lines at once.
- `Ctrl+Alt+X`: Clear the pending line queue.
- `Ctrl+Alt+R`: Compile and run C code (zero-setup remote sandbox, or local TinyCC if configured).

## Deploy Webpage to Vercel

`vercel.json` is configured to serve `web/` as a static site with a direct `.vsix` download link.

---
Built by [Shiva (@shiva4040)](https://github.com/shiva4040)
