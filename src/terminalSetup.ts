import * as vscode from 'vscode';

/**
 * Opens an interactive VS Code terminal that prompts "Enter your API key:"
 * and stores the entered key securely in VS Code SecretStorage.
 */
export function openTerminalApiSetup(
    context: vscode.ExtensionContext,
    onSaved?: () => void
): void {
    const writeEmitter = new vscode.EventEmitter<string>();
    const closeEmitter = new vscode.EventEmitter<number | void>();
    let buffer = '';

    const pty: vscode.Pseudoterminal = {
        onDidWrite: writeEmitter.event,
        onDidClose: closeEmitter.event,
        open: () => {
            writeEmitter.fire('SilentRun Setup\r\n');
            writeEmitter.fire('Enter your API key: ');
        },
        close: () => {
            writeEmitter.dispose();
            closeEmitter.dispose();
        },
        handleInput: async (data: string) => {
            // Enter
            if (data === '\r' || data === '\n') {
                const key = buffer.trim();
                writeEmitter.fire('\r\n');
                if (!key) {
                    writeEmitter.fire('No key entered. Cancelled.\r\n');
                    setTimeout(() => closeEmitter.fire(0), 800);
                    return;
                }
                await context.secrets.store('silentMacro.apiKey', key);
                await context.globalState.update('silentrun.setupCompleted', true);
                writeEmitter.fire('✓ API key saved. SilentRun is ready.\r\n');
                onSaved?.();
                setTimeout(() => closeEmitter.fire(0), 900);
                return;
            }

            // Ctrl+C
            if (data === '\x03') {
                writeEmitter.fire('^C\r\n');
                closeEmitter.fire(0);
                return;
            }

            // Ctrl+V: read from VS Code clipboard
            if (data === '\x16') {
                const clip = (await vscode.env.clipboard.readText()).replace(/[\r\n]/g, '');
                if (clip.length > 0) {
                    buffer += clip;
                    writeEmitter.fire('*'.repeat(clip.length));
                }
                return;
            }

            // Backspace
            if (data === '\x7f' || data === '\b') {
                if (buffer.length > 0) {
                    buffer = buffer.slice(0, -1);
                    writeEmitter.fire('\b \b');
                }
                return;
            }

            // Printable characters or pasted text
            const clean = data.replace(/[\r\n]/g, '');
            if (clean.length > 0) {
                buffer += clean;
                writeEmitter.fire('*'.repeat(clean.length));
            }
        }
    };

    const terminal = vscode.window.createTerminal({ name: 'SilentRun Setup', pty });
    terminal.show(false);
}
