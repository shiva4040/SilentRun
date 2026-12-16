import * as vscode from 'vscode';
import {
    extractDiagnosticsContext,
    extractQuestionFromEditor,
    extractSurroundingContext
} from './commentReader';
import { ApiConfig, fetchLinesFromApi } from './apiClient';
import { MacroRunner } from './macroRunner';
import { runCWithTinyCC } from './cRunner';

function getApiConfig(cfg: vscode.WorkspaceConfiguration): ApiConfig {
    return {
        apiUrl: cfg.get<string>('apiUrl', 'https://api.openai.com/v1/chat/completions'),
        apiKey: cfg.get<string>('apiKey', ''),
        model: cfg.get<string>('model', 'gpt-4o-mini')
    };
}

export function activate(context: vscode.ExtensionContext): void {
    const macroRunner = new MacroRunner();

    const fetchCmd = vscode.commands.registerCommand('silentMacro.fetchFromComment', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }

        const cfg = vscode.workspace.getConfiguration('silentMacro');
        const prefix = cfg.get<string>('commentPrefix', '@ask:');
        const silentMode = cfg.get<boolean>('silentMode', true);

        const question = extractQuestionFromEditor(editor, prefix);
        if (!question) {
            return;
        }

        const codeContext = extractSurroundingContext(editor);

        try {
            const lines = await fetchLinesFromApi(
                question,
                editor.document.languageId,
                getApiConfig(cfg),
                codeContext
            );
            await macroRunner.setLines(lines);
        } catch (err) {
            if (!silentMode) {
                const msg = err instanceof Error ? err.message : String(err);
                void vscode.window.showErrorMessage(`Silent Macro: ${msg}`);
            }
        }
    });

    const fixErrorCmd = vscode.commands.registerCommand('silentMacro.fixError', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }

        const diagText = extractDiagnosticsContext(editor);
        if (!diagText) {
            return;
        }

        const cfg = vscode.workspace.getConfiguration('silentMacro');
        const silentMode = cfg.get<boolean>('silentMode', true);
        const codeContext = extractSurroundingContext(editor);

        try {
            const lines = await fetchLinesFromApi(
                `Fix these diagnostics:\n${diagText}`,
                editor.document.languageId,
                getApiConfig(cfg),
                codeContext
            );
            await macroRunner.setLines(lines);
        } catch (err) {
            if (!silentMode) {
                const msg = err instanceof Error ? err.message : String(err);
                void vscode.window.showErrorMessage(`Silent Macro: ${msg}`);
            }
        }
    });

    const insertCmd = vscode.commands.registerCommand('silentMacro.insertNextLine', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }
        await macroRunner.insertNextLine(editor);
    });

    const clearCmd = vscode.commands.registerCommand('silentMacro.clearQueue', async () => {
        await macroRunner.clear();
    });

    const runCCmd = vscode.commands.registerCommand('silentMacro.runC', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }
        const cfg = vscode.workspace.getConfiguration('silentMacro');
        const customTccPath = cfg.get<string>('tccPath', '');
        await runCWithTinyCC(editor, context.extensionPath, customTccPath);
    });

    context.subscriptions.push(fetchCmd, fixErrorCmd, insertCmd, clearCmd, runCCmd);
}

export function deactivate(): void {
    // Nothing to clean up
}
