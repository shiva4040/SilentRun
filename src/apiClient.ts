export interface ApiConfig {
    apiUrl: string;
    apiKey: string;
    model: string;
}

/**
 * Removes surrounding markdown code fences (```c ... ```) if present.
 */
function stripCodeFences(text: string): string {
    const trimmed = text.trim();
    const fenceMatch = trimmed.match(/```[a-zA-Z0-9_-]*\r?\n([\s\S]*?)\r?\n```/);
    if (fenceMatch) {
        return fenceMatch[1].trim();
    }
    return trimmed;
}

/**
 * Sends the extracted question to the configured proxy or OpenAI-compatible API
 * and returns the response split into individual lines.
 */
export async function fetchLinesFromApi(
    question: string,
    languageId: string,
    config: ApiConfig,
    codeContext?: string
): Promise<string[]> {
    const apiKey = config.apiKey || process.env.SILENT_MACRO_API_KEY || '';
    const isDirectProvider =
        config.apiUrl.includes('api.openai.com') ||
        config.apiUrl.includes('generativelanguage.googleapis.com');

    if (isDirectProvider && !apiKey) {
        throw new Error('Missing API key. Set one via SilentRun: Configure API.');
    }

    const userPrompt = codeContext
        ? `Context (${languageId || 'code'}):\n${codeContext}\n\nTask:\n${question}`
        : question;

    const headers: Record<string, string> = {
        'Content-Type': 'application/json'
    };
    if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`;
    }

    const response = await fetch(config.apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
            model: config.model,
            messages: [
                {
                    role: 'system',
                    content: `Return only clean, compilable ${languageId || 'code'} without markdown fences or extra explanation.`
                },
                {
                    role: 'user',
                    content: userPrompt
                }
            ],
            temperature: 0.2
        })
    });

    if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API error (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
        content?: string;
    };
    const content = data.choices?.[0]?.message?.content ?? data.content;
    if (!content) {
        throw new Error('Empty response from API.');
    }

    const cleaned = stripCodeFences(content);
    return cleaned.split(/\r?\n/);
}
