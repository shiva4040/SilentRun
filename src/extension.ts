import * as vscode from 'vscode';
import {
    extractDiagnosticsContext,
    extractQuestionFromEditor,
    extractSurroundingContext
} from './commentReader';
import { ApiConfig, fetchLinesFromApi } from './apiClient';
import { MacroRunner } from './macroRunner';
import { runCWithTinyCC } from './cRunner';
import { checkForGitHubUpdate } from './updater';

async function getApiConfig(
    cfg: vscode.WorkspaceConfiguration,
    secrets: vscode.SecretStorage
): Promise<ApiConfig> {
    const secretKey = await secrets.get('silentMacro.apiKey');
    return {
        apiUrl: cfg.get<string>('apiUrl', 'https://silentrun.vercel.app/api/ask'),
        apiKey: secretKey || cfg.get<string>('apiKey', ''),
        model: cfg.get<string>('model', 'gemini-2.5-flash')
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
                await getApiConfig(cfg, context.secrets),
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
                await getApiConfig(cfg, context.secrets),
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

    const insertAllCmd = vscode.commands.registerCommand('silentMacro.insertAllLines', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }
        await macroRunner.insertAllLines(editor);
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
        const remoteApiUrl = cfg.get<string>('cRunnerApiUrl', 'https://emkc.org/api/v2/piston/execute');
        await runCWithTinyCC(editor, context.extensionPath, customTccPath, remoteApiUrl);
    });

    const configureApiCmd = vscode.commands.registerCommand('silentMacro.configureApi', async () => {
        const cfg = vscode.workspace.getConfiguration('silentMacro');
        const apiUrl = await vscode.window.showInputBox({
            title: 'SilentRun: API URL',
            value: cfg.get<string>('apiUrl', 'https://api.openai.com/v1/chat/completions'),
            ignoreFocusOut: true
        });
        if (apiUrl === undefined) {
            return;
        }

        const apiKey = await vscode.window.showInputBox({
            title: 'SilentRun: API Key',
            password: true,
            placeHolder: 'sk-...',
            ignoreFocusOut: true
        });
        if (apiKey === undefined) {
            return;
        }

        const model = await vscode.window.showInputBox({
            title: 'SilentRun: Model',
            value: cfg.get<string>('model', 'gpt-4o-mini'),
            ignoreFocusOut: true
        });
        if (model === undefined) {
            return;
        }

        await cfg.update('apiUrl', apiUrl, vscode.ConfigurationTarget.Global);
        await cfg.update('model', model, vscode.ConfigurationTarget.Global);
        if (apiKey.trim()) {
            await context.secrets.store('silentMacro.apiKey', apiKey.trim());
        }
        void vscode.window.showInformationMessage('SilentRun API configuration saved.');
    });

    const checkUpdatesCmd = vscode.commands.registerCommand('silentMacro.checkUpdates', async () => {
        const version = String(context.extension.packageJSON?.version ?? '0.1.0');
        await checkForGitHubUpdate(version, true);
    });

    context.subscriptions.push(
        fetchCmd,
        fixErrorCmd,
        insertCmd,
        insertAllCmd,
        clearCmd,
        runCCmd,
        configureApiCmd,
        checkUpdatesCmd
    );

    void promptInitialApiSetup(context);
    void checkForGitHubUpdate(String(context.extension.packageJSON?.version ?? '0.1.0'), false);
}

async function promptInitialApiSetup(context: vscode.ExtensionContext): Promise<void> {
    const alreadyPrompted = context.globalState.get<boolean>('silentrun.setupPrompted', false);
    const existingSecret = await context.secrets.get('silentMacro.apiKey');
    const existingSetting = vscode.workspace.getConfiguration('silentMacro').get<string>('apiKey', '');

    if (!alreadyPrompted && !existingSecret && !existingSetting) {
        await context.globalState.update('silentrun.setupPrompted', true);
        await vscode.commands.executeCommand('silentMacro.configureApi');
    }
}

export function deactivate(): void {
    // Nothing to clean up
}
