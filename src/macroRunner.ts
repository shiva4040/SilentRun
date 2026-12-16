import * as vscode from 'vscode';

const HAS_LINES_CONTEXT = 'silentMacro.hasLines';

/**
 * Manages a silent in-memory line queue that inserts one line per keybinding trigger.
 */
export class MacroRunner {
    private queue: string[] = [];

    private async updateContext(): Promise<void> {
        await vscode.commands.executeCommand('setContext', HAS_LINES_CONTEXT, this.queue.length > 0);
    }

    public async setLines(lines: string[]): Promise<void> {
        this.queue = [...lines];
        await this.updateContext();
    }

    public async clear(): Promise<void> {
        this.queue = [];
        await this.updateContext();
    }

    public async insertNextLine(editor: vscode.TextEditor): Promise<void> {
        if (this.queue.length === 0) {
            await this.updateContext();
            return;
        }

        const nextLine = this.queue.shift()!;
        const cursor = editor.selection.active;
        const currentLineText = editor.document.lineAt(cursor.line).text;
        const prefixNewline = currentLineText.trim().length > 0 ? '\n' : '';
        const textToInsert = `${prefixNewline}${nextLine}`;

        await editor.edit(
            (editBuilder) => {
                editBuilder.insert(cursor, textToInsert);
            },
            { undoStopBefore: false, undoStopAfter: true }
        );

        await this.updateContext();
    }
}
