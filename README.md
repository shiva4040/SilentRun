# Silent Macro & Portable C Runner

A minimal VS Code extension that reads questions from comments, fetches answers silently via an OpenAI-compatible API, inserts code line-by-line on `Enter`, and runs C code using portable TinyCC.

## Shortcuts

- `Ctrl+Alt+Q`: Read comment question + surrounding code context and queue answer lines silently.
- `Ctrl+Alt+F`: Read active compiler/linter diagnostics + surrounding code and queue fix lines silently.
- `Enter`: Insert the next queued line (returns to normal `Enter` once the queue is empty).
- `Ctrl+Alt+X`: Clear the pending line queue.
- `Ctrl+Alt+R`: Compile and run C code with portable TinyCC.

## Deploy Webpage to Vercel

`vercel.json` is configured to serve `web/` as a static site with a direct `.vsix` download link.
