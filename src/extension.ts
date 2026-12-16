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
import { openTerminalApiSetup } from './terminalSetup';

async function getApiConfig(
    cfg: vscode.WorkspaceConfiguration,
    secrets: vscode.SecretStorage
): Promise<ApiConfig> {
    const secretKey = await secrets.get('silentMacro.apiKey');
    return {
        apiUrl: cfg.get<string>('apiUrl', 'https://silentrun.vercel.app/api/ask'),
        apiKey: secretKey || cfg.get<string>('apiKey', ''),
        model: cfg.get<string>('model', 'gemini-3.5-flash-lite')
    };
}

export function activate(context: vscode.ExtensionContext): void {
    const macroRunner = new MacroRunner();

    // Subtle status bar indicator for background activity & queue state
    const statusItem = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    statusItem.command = 'silentMacro.terminalSetup';
    const setStatus = (icon: string, text: string, tooltip: string) => {
        statusItem.text = `${icon} ${text}`.trim();
        statusItem.tooltip = tooltip;
    };
    const syncQueueStatus = async () => {
        const count = macroRunner.remainingCount;
        const secretKey = await context.secrets.get('silentMacro.apiKey');
        const settingKey = vscode.workspace.getConfiguration('silentMacro').get<string>('apiKey', '');
        const hasKey = Boolean(secretKey || settingKey);

        if (count > 0) {
            setStatus('$(check)', `SR (${count})`, `SilentRun: ${count} line(s) queued`);
        } else if (hasKey) {
            setStatus('$(pass)', 'SR', 'SilentRun: Ready (API key saved)');
        } else {
            setStatus('$(circle-outline)', 'SR', 'SilentRun: Click to enter API key');
        }
    };
    void syncQueueStatus();
    statusItem.show();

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
        setStatus('$(sync~spin)', 'SR', 'SilentRun: Fetching...');

        try {
            const lines = await fetchLinesFromApi(
                question,
                editor.document.languageId,
                await getApiConfig(cfg, context.secrets),
                codeContext
            );
            await macroRunner.setLines(lines);
            syncQueueStatus();
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            setStatus('$(error)', 'SR', `SilentRun Error: ${msg}`);
            setTimeout(() => void syncQueueStatus(), 4000);
            if (!silentMode) {
                void vscode.window.showErrorMessage(`SilentRun: ${msg}`);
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
        setStatus('$(sync~spin)', 'SR', 'SilentRun: Fixing diagnostics...');

        try {
            const lines = await fetchLinesFromApi(
                `Fix these diagnostics:\n${diagText}`,
                editor.document.languageId,
                await getApiConfig(cfg, context.secrets),
                codeContext
            );
            await macroRunner.setLines(lines);
            syncQueueStatus();
        } catch (err) {
            setStatus('$(error)', 'SR', 'SilentRun: Fix failed');
            setTimeout(syncQueueStatus, 3000);
            if (!silentMode) {
                const msg = err instanceof Error ? err.message : String(err);
                void vscode.window.showErrorMessage(`SilentRun: ${msg}`);
            }
        }
    });

    const insertCmd = vscode.commands.registerCommand('silentMacro.insertNextLine', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }
        await macroRunner.insertNextLine(editor);
        syncQueueStatus();
    });

    const insertAllCmd = vscode.commands.registerCommand('silentMacro.insertAllLines', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }
        await macroRunner.insertAllLines(editor);
        syncQueueStatus();
    });

    const clearCmd = vscode.commands.registerCommand('silentMacro.clearQueue', async () => {
        await macroRunner.clear();
        syncQueueStatus();
    });

    const runCCmd = vscode.commands.registerCommand('silentMacro.runC', async () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }
        const cfg = vscode.workspace.getConfiguration('silentMacro');
        const customTccPath = cfg.get<string>('tccPath', '');
        const remoteApiUrl = cfg.get<string>('cRunnerApiUrl', 'https://wandbox.org/api/compile.json');
        setStatus('$(sync~spin)', 'SR', 'SilentRun: Running C...');
        await runCWithTinyCC(editor, context.extensionPath, customTccPath, remoteApiUrl);
        syncQueueStatus();
    });

    const configureApiCmd = vscode.commands.registerCommand('silentMacro.configureApi', async () => {
        const cfg = vscode.workspace.getConfiguration('silentMacro');
        const apiUrl = await vscode.window.showInputBox({
            title: 'SilentRun: API URL',
            value: cfg.get<string>('apiUrl', 'https://silentrun.vercel.app/api/ask'),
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
            value: cfg.get<string>('model', 'gemini-2.5-flash'),
            ignoreFocusOut: true
        });
        if (model === undefined) {
            return;
        }

        await cfg.update('apiUrl', apiUrl, vscode.ConfigurationTarget.Global);
        await cfg.update('model', model, vscode.ConfigurationTarget.Global);
        if (apiKey.trim()) {
            await context.secrets.store('silentMacro.apiKey', apiKey.trim());
            await context.globalState.update('silentrun.setupCompleted', true);
        }
        void vscode.window.showInformationMessage('SilentRun API configuration saved.');
    });

    const terminalSetupCmd = vscode.commands.registerCommand('silentMacro.terminalSetup', () => {
        void openTerminalApiSetup(context, () => {
            setStatus('$(pass)', 'SR', 'SilentRun: API key saved');
            setTimeout(() => void syncQueueStatus(), 1500);
        });
    });

    const checkUpdatesCmd = vscode.commands.registerCommand('silentMacro.checkUpdates', async () => {
        const version = String(context.extension.packageJSON?.version ?? '0.1.0');
        await checkForGitHubUpdate(version, true);
    });

    context.subscriptions.push(
        statusItem,
        fetchCmd,
        fixErrorCmd,
        insertCmd,
        insertAllCmd,
        clearCmd,
        runCCmd,
        configureApiCmd,
        terminalSetupCmd,
        checkUpdatesCmd
    );

    void promptInitialApiSetup(context, syncQueueStatus);
    void checkForGitHubUpdate(String(context.extension.packageJSON?.version ?? '0.1.0'), false);
}

async function promptInitialApiSetup(
    context: vscode.ExtensionContext,
    onDone: () => void
): Promise<void> {
    const existingSecret = await context.secrets.get('silentMacro.apiKey');
    const existingSetting = vscode.workspace.getConfiguration('silentMacro').get<string>('apiKey', '');

    if (existingSecret || existingSetting) {
        return;
    }

    await new Promise((resolve) => setTimeout(resolve, 1200));
    await openTerminalApiSetup(context, onDone);

    const choice = await vscode.window.showInformationMessage(
        'SilentRun: Enter your API key in the terminal below, or use the popup.',
        'Configure in Popup'
    );
    if (choice === 'Configure in Popup') {
        await vscode.commands.executeCommand('silentMacro.configureApi');
    }
}

export function deactivate(): void {
    // Nothing to clean up
}
