import * as vscode from 'vscode';

const HAS_LINES_CONTEXT = 'silentMacro.hasLines';

/**
 * Manages a silent in-memory line queue that inserts one line or all lines on shortcut trigger.
 */
export class MacroRunner {
    private queue: string[] = [];

    private async updateContext(): Promise<void> {
        await vscode.commands.executeCommand('setContext', HAS_LINES_CONTEXT, this.queue.length > 0);
    }

    public get remainingCount(): number {
        return this.queue.length;
    }

    public async setLines(lines: string[]): Promise<void> {
        this.queue = [...lines];
        await this.updateContext();
    }

    public async clear(): Promise<void> {
        this.queue = [];
        await this.updateContext();
    }

    private async insertTextAtLineEnd(editor: vscode.TextEditor, text: string): Promise<void> {
        const cursor = editor.selection.active;
        const lineEnd = editor.document.lineAt(cursor.line).range.end;
        const currentLineText = editor.document.lineAt(cursor.line).text;
        const prefixNewline = currentLineText.trim().length > 0 ? '\n' : '';
        const textToInsert = `${prefixNewline}${text}`;

        await editor.edit(
            (editBuilder) => {
                editBuilder.insert(lineEnd, textToInsert);
            },
            { undoStopBefore: false, undoStopAfter: true }
        );

        const insertedLines = textToInsert.split('\n');
        const newLine = lineEnd.line + insertedLines.length - 1;
        const newChar =
            insertedLines.length === 1
                ? lineEnd.character + insertedLines[0].length
                : insertedLines[insertedLines.length - 1].length;
        const newPos = new vscode.Position(newLine, newChar);
        editor.selection = new vscode.Selection(newPos, newPos);
    }

    public async insertNextLine(editor: vscode.TextEditor): Promise<void> {
        if (this.queue.length === 0) {
            await this.updateContext();
            return;
        }

        const nextLine = this.queue.shift()!;
        await this.insertTextAtLineEnd(editor, nextLine);
        await this.updateContext();
    }

    public async insertAllLines(editor: vscode.TextEditor): Promise<void> {
        if (this.queue.length === 0) {
            await this.updateContext();
            return;
        }

        const allText = this.queue.join('\n');
        this.queue = [];
        await this.insertTextAtLineEnd(editor, allText);
        await this.updateContext();
    }
}
