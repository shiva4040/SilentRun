import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as os from 'os';
import { execFile } from 'child_process';

let outputChannel: vscode.OutputChannel | undefined;

function getOutputChannel(): vscode.OutputChannel {
    if (!outputChannel) {
        outputChannel = vscode.window.createOutputChannel('Portable C Runner');
    }
    return outputChannel;
}

/**
 * Resolves the portable TinyCC executable, falling back to system tcc if not bundled yet.
 */
function resolveTccBinary(extensionPath: string, customPath: string): string {
    if (customPath && fs.existsSync(customPath)) {
        return customPath;
    }

    const exeName = process.platform === 'win32' ? 'tcc.exe' : 'tcc';
    const bundledPath = path.join(extensionPath, 'bin', 'tcc', exeName);
    if (fs.existsSync(bundledPath)) {
        return bundledPath;
    }

    return exeName;
}

/**
 * Compiles and executes the current editor's C code using TinyCC (-run).
 */
export async function runCWithTinyCC(
    editor: vscode.TextEditor,
    extensionPath: string,
    customTccPath: string
): Promise<void> {
    const tccBin = resolveTccBinary(extensionPath, customTccPath);
    const channel = getOutputChannel();

    let filePath = editor.document.fileName;
    let isTemp = false;

    if (editor.document.isUntitled || editor.document.isDirty || !filePath.endsWith('.c')) {
        filePath = path.join(os.tmpdir(), `silent_macro_${Date.now()}.c`);
        fs.writeFileSync(filePath, editor.document.getText(), 'utf8');
        isTemp = true;
    }

    channel.clear();
    channel.show(true);

    await new Promise<void>((resolve) => {
        execFile(tccBin, ['-run', filePath], { timeout: 10000 }, (error, stdout, stderr) => {
            if (stdout) {
                channel.append(stdout);
            }
            if (stderr) {
                channel.append(stderr);
            }
            if (error && !stderr) {
                channel.appendLine(
                    `Failed to run TinyCC (${tccBin}): ${error.message}\n` +
                    `Place portable tcc.exe in "${path.join(extensionPath, 'bin', 'tcc')}" or set silentMacro.tccPath.`
                );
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
