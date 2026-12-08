export interface AIConfig {
  provider?: 'gemini' | 'ollama' | 'custom';
  endpoint?: string;
  apiKey?: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
  adminNotifyPhone?: string;
}

export const AIConfig = {};

// Helper to asynchronously persist a discovered working model to Firestore settings
async function persistWorkingModel(workingModel: string) {
  try {
    const { getAdminDb } = await import('./firebaseAdmin.js');
    const db = getAdminDb();
    if (db) {
      await db.collection('settings').doc('ai_automation').set({
        model: workingModel,
        updatedAt: new Date().toISOString()
      }, { merge: true });
      console.log(`[AI] Auto-healed and updated Firestore settings/ai_automation.model to "${workingModel}".`);
    }
  } catch {
    // Non-fatal if Firestore admin is unavailable
  }
}

// Dynamically query Google's live model catalog for this specific key
async function discoverWorkingGeminiModels(endpoint: string, apiKey: string): Promise<string[]> {
  try {
    const listResp = await fetch(`${endpoint}/v1beta/models?key=${apiKey}`, { signal: AbortSignal.timeout(8000) });
    if (!listResp.ok) return [];
    const listData = await listResp.json();
    if (!Array.isArray(listData.models)) return [];

    const candidates: string[] = listData.models
      .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m: any) => (m.name || '').replace(/^models\//, ''))
      .filter((name: string) => 
        Boolean(name) &&
        !name.includes('-tts') && 
        !name.includes('-image') && 
        !name.includes('-clip') && 
        !name.includes('-transcribe') &&
        !name.includes('robotics') &&
        !name.includes('banana')
      );

    // Sort candidates dynamically:
    // 1. Text models with 'flash' get highest priority, followed by 'pro'
    // 2. Higher version strings sort higher (e.g. 3.8 > 3.5 > 2.5 > 2.0)
    candidates.sort((a, b) => {
      const aScore = a.includes('flash') ? 2 : (a.includes('pro') ? 1 : 0);
      const bScore = b.includes('flash') ? 2 : (b.includes('pro') ? 1 : 0);
      if (aScore !== bScore) return bScore - aScore;
      return b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' });
    });

    return candidates;
  } catch (err) {
    return [];
  }
}

// Universal AI Caller supporting Ollama (Local/Remote), Gemini, and Custom OpenAI-compatible endpoints
// Strictly NO fake fallback copy: on error it throws descriptive errors so failures are loud and explicit.
export async function callAI(config: AIConfig, prompt: string, jsonMode = false, systemPrompt?: string): Promise<string> {
  const provider = config.provider || 'gemini';
  let model = (config.model || process.env.AI_MODEL || (provider === 'gemini' ? (process.env.GEMINI_MODEL || '') : 'llama3.2:latest')).trim();

  if (provider === 'ollama') {
    let endpoint = (config.endpoint || 'http://localhost:11434').trim().replace(/\/+$/, '');
    if (!endpoint.startsWith('http://') && !endpoint.startsWith('https://')) {
      endpoint = `http://${endpoint}`;
    }
    try {
      const messages: Array<{ role: string; content: string }> = [];
      if (systemPrompt && systemPrompt.trim()) {
        messages.push({ role: 'system', content: systemPrompt.trim() });
      }
      messages.push({ role: 'user', content: prompt });

      const response = await fetch(`${endpoint}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'Seventy1-AI/1.0', 'Accept': 'application/json' },
        signal: AbortSignal.timeout(60000),
        body: JSON.stringify({
          model: model || 'llama3.2:latest',
          messages,
          stream: false,
          format: jsonMode ? 'json' : undefined,
          options: {
            num_predict: config.maxTokens || 250,
            temperature: config.temperature ?? 0.7
          }
        })
      });

      if (!response.ok) {
        // Fallback to /api/generate if /api/chat is not supported
        const fullPrompt = systemPrompt ? `${systemPrompt}\n\n${prompt}` : prompt;
        const fallbackResp = await fetch(`${endpoint}/api/generate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: model || 'llama3.2:latest',
            prompt: fullPrompt,
            stream: false,
            options: { num_predict: config.maxTokens || 250, temperature: config.temperature ?? 0.7 }
          })
        });
        if (fallbackResp.ok) {
          const fbData = await fallbackResp.json();
          return fbData.response || '';
        }
        const errText = await response.text();
        throw new Error(`Ollama error (${response.status}) on model "${model}": ${errText}`);
      }

      const data = await response.json();
      const output = data.message?.content || data.response || '';
      if (!output.trim()) {
        throw new Error(`Ollama returned an empty response for model "${model}".`);
      }
      return output;
    } catch (err: any) {
      if (err.cause?.code === 'ECONNREFUSED' || err.message?.includes('fetch failed') || err.message?.includes('ECONNREFUSED')) {
        const isLocal = endpoint.includes('localhost') || endpoint.includes('127.0.0.1');
        const causeMsg = err.cause ? ` [Cause: ${err.cause.message || err.cause.code || JSON.stringify(err.cause)}]` : '';
        throw new Error(isLocal
          ? `Cannot reach Ollama at "${endpoint}" from the cloud server. Cloud deployments cannot reach your private laptop's localhost. Enter a public HTTPS tunnel URL (via Cloudflare Tunnel or ngrok) or run the platform locally at http://localhost:5173.`
          : `Could not connect to Ollama at "${endpoint}": ${err.message}${causeMsg}. Make sure Ollama is running and accessible.`);
      }
      throw err;
    }
  }

  if (provider === 'custom') {
    let endpoint = (config.endpoint || 'http://localhost:1234/v1').replace(/\/+$/, '');
    if (!endpoint.endsWith('/chat/completions')) {
      endpoint = endpoint.endsWith('/v1') ? `${endpoint}/chat/completions` : `${endpoint}/v1/chat/completions`;
    }

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey) headers['Authorization'] = `Bearer ${config.apiKey}`;

    const messages: Array<{ role: string; content: string }> = [];
    if (systemPrompt && systemPrompt.trim()) {
      messages.push({ role: 'system', content: systemPrompt.trim() });
    }
    messages.push({ role: 'user', content: prompt });

    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: model || 'default',
        messages,
        temperature: config.temperature ?? 0.7,
        max_tokens: config.maxTokens || 300,
        ...(jsonMode ? { response_format: { type: 'json_object' } } : {})
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Custom AI Endpoint error (${response.status}) on model "${model}": ${errText}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content || '';
    if (!content.trim()) {
      throw new Error(`Custom AI Endpoint returned an empty response for model "${model}".`);
    }
    return content;
  }

  // Google Gemini API
  const apiKey = config.apiKey || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured. Please enter your API key in Settings or configure your local Ollama endpoint.');
  }

  const endpoint = (config.endpoint || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');

  const executeGemini = async (targetModel: string): Promise<string> => {
    const cleanModel = (targetModel || '').replace(/^models\//, '').trim();
    if (!cleanModel) {
      throw new Error('No target model specified for Gemini generation.');
    }
    const url = `${endpoint}/v1beta/models/${cleanModel}:generateContent?key=${apiKey}`;

    const bodyPayload: any = {
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
        temperature: config.temperature ?? 0.7,
        maxOutputTokens: config.maxTokens || 350
      }
    };
    if (systemPrompt && systemPrompt.trim()) {
      bodyPayload.system_instruction = {
        parts: [{ text: systemPrompt.trim() }]
      };
    }

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(bodyPayload)
    });

    if (!response.ok) {
      const errText = await response.text();
      let parsedMsg = errText;
      try {
        const errJson = JSON.parse(errText);
        parsedMsg = errJson.error?.message || errText;
      } catch {}
      throw new Error(`Gemini API error (${response.status}) on model "${cleanModel}": ${parsedMsg}`);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!text.trim()) {
      throw new Error(`Gemini returned an empty response for model "${cleanModel}".`);
    }
    return text;
  };

  // If no model was passed, discover available models from Google dynamically
  let targetModel = model;
  if (!targetModel) {
    const discovered = await discoverWorkingGeminiModels(endpoint, apiKey);
    if (discovered.length > 0) {
      targetModel = discovered[0];
    } else {
      throw new Error('No compatible Gemini generative text models were discovered for this API key.');
    }
  }

  try {
    return await executeGemini(targetModel);
  } catch (primaryErr: any) {
    const errMsg = primaryErr.message || '';
    const isModelIssue = errMsg.includes('404') || 
                         errMsg.includes('not found') || 
                         errMsg.includes('no longer available') || 
                         errMsg.includes('not supported for generateContent');

    if (!isModelIssue) {
      // Re-throw if it's an authentic credential (400) or quota (429) error
      throw primaryErr;
    }

    console.warn(`[AI] Model "${targetModel}" failed with model issue: ${errMsg}. Initiating dynamic self-healing...`);

    // 1. Check if Google literally recommended a specific model in their error message
    // Example: "Please update your code to use models/gemini-3.8-flash for the latest features and improvements."
    const suggestedMatch = errMsg.match(/use\s+models\/([a-zA-Z0-9._-]+)/i) || errMsg.match(/models\/([a-zA-Z0-9._-]+)\s+(is|for)/i);
    if (suggestedMatch && suggestedMatch[1] && suggestedMatch[1] !== targetModel) {
      const suggestedModel = suggestedMatch[1];
      try {
        console.log(`[AI] Attempting Google's recommended replacement model "${suggestedModel}"...`);
        const result = await executeGemini(suggestedModel);
        persistWorkingModel(suggestedModel).catch(() => {});
        return result;
      } catch (suggestErr: any) {
        console.warn(`[AI] Suggested model "${suggestedModel}" failed: ${suggestErr.message}`);
      }
    }

    // 2. Discover live candidates dynamically from Google for this exact key
    const available = await discoverWorkingGeminiModels(endpoint, apiKey);
    const candidates = available.filter(m => m !== targetModel);

    for (const candidate of candidates.slice(0, 5)) {
      try {
        console.log(`[AI] Trying dynamic candidate model "${candidate}"...`);
        const result = await executeGemini(candidate);
        persistWorkingModel(candidate).catch(() => {});
        return result;
      } catch (candErr: any) {
        console.warn(`[AI] Candidate model "${candidate}" failed: ${candErr.message}`);
      }
    }

    // If all dynamic candidates failed, throw the original diagnostic error
    throw primaryErr;
  }
}
