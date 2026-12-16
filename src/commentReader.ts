import * as vscode from 'vscode';

const COMMENT_LINE_RE = /^\s*(?:\/\/+|#|\/\*+|\*+\/?|--)\s?/;

/**
 * Strips leading comment tokens and an optional prefix (e.g. "@ask:") from a line.
 */
function cleanCommentLine(line: string, prefix: string): string {
    let cleaned = line.replace(COMMENT_LINE_RE, '').replace(/\*\/\s*$/, '').trim();
    if (prefix && cleaned.toLowerCase().startsWith(prefix.toLowerCase())) {
        cleaned = cleaned.slice(prefix.length).trim();
    }
    return cleaned;
}

/**
 * Extracts a question from the active selection, the nearest comment block
 * at/above the cursor (skipping blank lines), or the first comment in the file.
 */
export function extractQuestionFromEditor(editor: vscode.TextEditor, prefix: string): string | null {
    const { document, selection } = editor;

    if (!selection.isEmpty) {
        const selected = document.getText(selection).trim();
        return selected ? cleanCommentLine(selected, prefix) : null;
    }

    const isCommentLine = (text: string): boolean => {
        const t = text.trim();
        return (
            t.startsWith('//') ||
            t.startsWith('#') ||
            t.startsWith('/*') ||
            t.startsWith('*') ||
            t.startsWith('--')
        );
    };

    const collectBlockEndingAt = (endIdx: number): string | null => {
        const lines: string[] = [];
        let idx = endIdx;
        while (idx >= 0) {
            const raw = document.lineAt(idx).text;
            const trimmed = raw.trim();
            if (!isCommentLine(raw)) {
                break;
            }
            const cleaned = cleanCommentLine(raw, prefix);
            if (cleaned) {
                lines.unshift(cleaned);
            }
            if (trimmed.startsWith('/*')) {
                break;
            }
            idx--;
        }
        const q = lines.join(' ').trim();
        return q.length > 0 ? q : null;
    };

    // 1. Walk upwards from cursor, skipping blank lines to find the nearest comment block
    let scanIdx = selection.active.line;
    while (scanIdx >= 0 && document.lineAt(scanIdx).text.trim().length === 0) {
        scanIdx--;
    }
    if (scanIdx >= 0 && isCommentLine(document.lineAt(scanIdx).text)) {
        const found = collectBlockEndingAt(scanIdx);
        if (found) {
            return found;
        }
    }

    // 2. Fallback: find the first comment line anywhere in the document
    for (let i = 0; i < document.lineCount; i++) {
        if (isCommentLine(document.lineAt(i).text)) {
            const found = collectBlockEndingAt(i);
            if (found) {
                return found;
            }
        }
    }

    // 3. Last resort: use current non-empty line text
    const currentText = document.lineAt(selection.active.line).text.trim();
    return currentText.length > 0 ? cleanCommentLine(currentText, prefix) : null;
}

/**
 * Captures up to `radius` lines before and after the cursor as surrounding code context.
 */
export function extractSurroundingContext(editor: vscode.TextEditor, radius = 30): string {
    const { document, selection } = editor;
    const startLine = Math.max(0, selection.active.line - radius);
    const endLine = Math.min(document.lineCount - 1, selection.active.line + radius);
    const range = new vscode.Range(startLine, 0, endLine, document.lineAt(endLine).text.length);
    return document.getText(range);
}

/**
 * Collects active compiler/linter diagnostics near the cursor (or across the file).
 */
export function extractDiagnosticsContext(editor: vscode.TextEditor): string | null {
    const diagnostics = vscode.languages.getDiagnostics(editor.document.uri);
    const errors = diagnostics.filter((d) => d.severity === vscode.DiagnosticSeverity.Error || d.severity === vscode.DiagnosticSeverity.Warning);
    if (errors.length === 0) {
        return null;
    }

    return errors
        .slice(0, 5)
        .map((d) => `Line ${d.range.start.line + 1}: ${d.message}`)
        .join('\n');
}

