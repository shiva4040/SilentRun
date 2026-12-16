import * as vscode from 'vscode';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const LATEST_RELEASE_URL = 'https://api.github.com/repos/shiva4040/SilentRun/releases/latest';

function isNewerVersion(latest: string, current: string): boolean {
    const clean = (v: string) => v.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
    const a = clean(latest);
    const b = clean(current);
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const av = a[i] ?? 0;
        const bv = b[i] ?? 0;
        if (av > bv) return true;
        if (av < bv) return false;
    }
    return false;
}

/**
 * Checks GitHub Releases for a newer .vsix version and installs it in VS Code if confirmed.
 */
export async function checkForGitHubUpdate(
    currentVersion: string,
    notifyIfUpToDate: boolean
): Promise<void> {
    try {
        const res = await fetch(LATEST_RELEASE_URL, {
            headers: { 'User-Agent': 'SilentRun-VSCode-Extension' }
        });
        if (!res.ok) {
            if (notifyIfUpToDate) {
                void vscode.window.showWarningMessage(`SilentRun: Update check failed (${res.status}).`);
            }
            return;
        }

        const release = (await res.json()) as {
            tag_name?: string;
            assets?: Array<{ name?: string; browser_download_url?: string }>;
        };

        const latestTag = release.tag_name;
        const vsixAsset = release.assets?.find((a) => a.name?.endsWith('.vsix'));

        if (!latestTag || !vsixAsset?.browser_download_url || !isNewerVersion(latestTag, currentVersion)) {
            if (notifyIfUpToDate) {
                void vscode.window.showInformationMessage(`SilentRun v${currentVersion} is up to date.`);
            }
            return;
        }

        const choice = await vscode.window.showInformationMessage(
            `SilentRun ${latestTag} is available on GitHub.`,
            'Install Update'
        );
        if (choice !== 'Install Update') {
            return;
        }

        const downloadRes = await fetch(vsixAsset.browser_download_url);
        if (!downloadRes.ok) {
            void vscode.window.showErrorMessage('SilentRun: Failed to download update.');
            return;
        }

        const buffer = Buffer.from(await downloadRes.arrayBuffer());
        const tmpVsix = path.join(os.tmpdir(), `silentrun-${latestTag}.vsix`);
        fs.writeFileSync(tmpVsix, buffer);

        await vscode.commands.executeCommand(
            'workbench.extensions.installExtension',
            vscode.Uri.file(tmpVsix)
        );
        void vscode.window.showInformationMessage(`SilentRun ${latestTag} installed. Reload VS Code to activate.`);
    } catch {
        if (notifyIfUpToDate) {
            void vscode.window.showWarningMessage('SilentRun: Could not reach GitHub Releases.');
        }
    }
}
