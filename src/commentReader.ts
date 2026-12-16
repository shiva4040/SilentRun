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
 * Extracts a question from the active selection or the comment block at/above the cursor.
 */
export function extractQuestionFromEditor(editor: vscode.TextEditor, prefix: string): string | null {
    const { document, selection } = editor;

    if (!selection.isEmpty) {
        const selected = document.getText(selection).trim();
        return selected ? cleanCommentLine(selected, prefix) : null;
    }

    const cursorLine = selection.active.line;
    const lines: string[] = [];

    // Walk upwards while lines look like comments (or start from current line)
    let lineIdx = cursorLine;
    while (lineIdx >= 0) {
        const raw = document.lineAt(lineIdx).text;
        const trimmed = raw.trim();
        const isComment =
            trimmed.startsWith('//') ||
            trimmed.startsWith('#') ||
            trimmed.startsWith('/*') ||
            trimmed.startsWith('*') ||
            trimmed.startsWith('--');

        if (!isComment) {
            if (lineIdx === cursorLine && trimmed.length > 0) {
                lines.unshift(trimmed);
            }
            break;
        }

        const cleaned = cleanCommentLine(raw, prefix);
        if (cleaned) {
            lines.unshift(cleaned);
        }
        if (trimmed.startsWith('/*')) {
            break;
        }
        lineIdx--;
    }

    const question = lines.join(' ').trim();
    return question.length > 0 ? question : null;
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

