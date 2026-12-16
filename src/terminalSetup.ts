import * as vscode from 'vscode';

let activeSetupTerminal: vscode.Terminal | undefined;

function maskKey(key: string): string {
    if (key.length <= 4) {
        return '****';
    }
    return `****${key.slice(-4)}`;
}

/**
 * Opens an interactive VS Code terminal that prompts "Enter your API key:"
 * and stores the entered key securely in VS Code SecretStorage and user settings.
 */
export async function openTerminalApiSetup(
    context: vscode.ExtensionContext,
    onSaved?: () => void
): Promise<void> {
    if (activeSetupTerminal && activeSetupTerminal.exitStatus === undefined) {
        activeSetupTerminal.show(false);
        return;
    }

    const existingSecret = await context.secrets.get('silentMacro.apiKey');
    const existingSetting = vscode.workspace.getConfiguration('silentMacro').get<string>('apiKey', '');
    const currentKey = existingSecret || existingSetting || '';

    const writeEmitter = new vscode.EventEmitter<string>();
    const closeEmitter = new vscode.EventEmitter<number | void>();
    let buffer = '';

    const pty: vscode.Pseudoterminal = {
        onDidWrite: writeEmitter.event,
        onDidClose: closeEmitter.event,
        open: () => {
            writeEmitter.fire('SilentRun Setup\r\n');
            if (currentKey) {
                writeEmitter.fire(`Saved API key: ${maskKey(currentKey)}\r\n`);
                writeEmitter.fire('Enter new API key (or press Enter to keep): ');
            } else {
                writeEmitter.fire('Enter your API key: ');
            }
        },
        close: () => {
            if (activeSetupTerminal) {
                activeSetupTerminal = undefined;
            }
            writeEmitter.dispose();
            closeEmitter.dispose();
        },
        handleInput: async (data: string) => {
            // Enter
            if (data === '\r' || data === '\n') {
                const key = buffer.trim();
                writeEmitter.fire('\r\n');
                if (!key) {
                    if (currentKey) {
                        writeEmitter.fire(`✓ Keeping existing API key (${maskKey(currentKey)}).\r\n`);
                        onSaved?.();
                    } else {
                        writeEmitter.fire('No key entered. Cancelled.\r\n');
                    }
                    setTimeout(() => closeEmitter.fire(0), 900);
                    return;
                }
                await context.secrets.store('silentMacro.apiKey', key);
                await vscode.workspace
                    .getConfiguration('silentMacro')
                    .update('apiKey', key, vscode.ConfigurationTarget.Global);
                await context.globalState.update('silentrun.setupCompleted', true);
                writeEmitter.fire(`✓ API key saved (${maskKey(key)}). SilentRun is ready.\r\n`);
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

    activeSetupTerminal = vscode.window.createTerminal({ name: 'SilentRun Setup', pty });
    activeSetupTerminal.show(false);
}
