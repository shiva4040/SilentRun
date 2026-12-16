import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { execFile } from 'child_process';

let outputChannel: vscode.OutputChannel | undefined;

function getOutputChannel(): vscode.OutputChannel {
    if (!outputChannel) {
        outputChannel = vscode.window.createOutputChannel('C Runner');
    }
    return outputChannel;
}

/**
 * Checks if a local TinyCC binary is available (custom path or bundled bin/tcc).
 */
function findLocalTcc(extensionPath: string, customPath: string): string | null {
    if (customPath && fs.existsSync(customPath)) {
        return customPath;
    }

    const exeName = process.platform === 'win32' ? 'tcc.exe' : 'tcc';
    const bundledPath = path.join(extensionPath, 'bin', 'tcc', exeName);
    if (fs.existsSync(bundledPath)) {
        return bundledPath;
    }

    return null;
}

/**
 * Executes C code using a zero-setup remote sandbox API (Wandbox gcc-head).
 */
async function runCRemote(code: string, apiUrl: string, channel: vscode.OutputChannel): Promise<void> {
    const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            compiler: 'gcc-head',
            code
        })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Remote C runner error (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as {
        compiler_error?: string;
        compiler_output?: string;
        program_output?: string;
        program_error?: string;
    };

    if (data.compiler_output) {
        channel.append(data.compiler_output);
    }
    if (data.compiler_error) {
        channel.append(data.compiler_error);
    }
    if (data.program_output) {
        channel.append(data.program_output);
    }
    if (data.program_error) {
        channel.append(data.program_error);
    }
}

/**
 * Compiles and executes the current editor's C code.
 * Uses local TinyCC if present, otherwise falls back to the zero-setup remote sandbox API.
 */
export async function runCWithTinyCC(
    editor: vscode.TextEditor,
    extensionPath: string,
    customTccPath: string,
    remoteApiUrl: string
): Promise<void> {
    const channel = getOutputChannel();
    channel.clear();
    channel.show(true);

    const localTcc = findLocalTcc(extensionPath, customTccPath);
    if (!localTcc) {
        try {
            await runCRemote(editor.document.getText(), remoteApiUrl, channel);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            channel.appendLine(msg);
        }
        return;
    }

    let filePath = editor.document.fileName;
    let isTemp = false;

    if (editor.document.isUntitled || editor.document.isDirty || !filePath.endsWith('.c')) {
        filePath = path.join(os.tmpdir(), `silent_macro_${Date.now()}.c`);
        fs.writeFileSync(filePath, editor.document.getText(), 'utf8');
        isTemp = true;
    }

    await new Promise<void>((resolve) => {
        execFile(localTcc, ['-run', filePath], { timeout: 10000 }, (error, stdout, stderr) => {
            if (stdout) {
                channel.append(stdout);
            }
            if (stderr) {
                channel.append(stderr);
            }
            if (error && !stderr) {
                channel.appendLine(`TinyCC error: ${error.message}`);
            }
            if (isTemp) {
                try {
                    fs.unlinkSync(filePath);
                } catch {
                    // Ignore temp cleanup errors
                }
            }
            resolve();
        });
    });
}
