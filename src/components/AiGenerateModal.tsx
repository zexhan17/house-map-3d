import { useState } from 'preact/hooks';
import type { HouseProject } from '../types/house';
import {
  AI_PROVIDER_DEFAULTS,
  buildAiPromptTemplate,
  extractAndParseAiJson,
  generateHouseWithApi,
  generateSmartHouseOffline,
  type AiProvider,
} from '../core/aiGenerator';

export interface AiGenerateModalProps {
  onClose: () => void;
  onApplyProject: (project: HouseProject, sourceLabel: string) => void;
}

type AiTab = 'instant' | 'auto_api' | 'manual_prompt';

const EXAMPLE_PROMPTS = [
  '3 bedroom 2-story modern house with garage, open kitchen, living room, home office, and garden patio',
  '10 marla 2-floor family home with 4 bedrooms, 3 baths, dining room, and car parking',
  'Cozy single-story 2 bedroom cottage with studio office and backyard deck (11x8m)',
  'Compact studio apartment with open kitchen, bathroom, and balcony (8x7m)',
];

const SESSION_KEY_PREFIX = 'housemap3d:temp_api_key:';

export function AiGenerateModal({ onClose, onApplyProject }: AiGenerateModalProps) {
  const [tab, setTab] = useState<AiTab>('instant');
  const [description, setDescription] = useState(EXAMPLE_PROMPTS[0]);

  // Automatic BYOK API state
  const [provider, setProvider] = useState<AiProvider>('gemini');
  const [model, setModel] = useState(AI_PROVIDER_DEFAULTS.gemini.model);
  const [apiKey, setApiKey] = useState(() => sessionStorage.getItem(`${SESSION_KEY_PREFIX}gemini`) ?? '');
  const [rememberSession, setRememberSession] = useState(false);
  const [ollamaUrl, setOllamaUrl] = useState('http://localhost:11434');

  // Manual Paste JSON state
  const [pastedJson, setPastedJson] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleProviderChange = (next: AiProvider) => {
    setProvider(next);
    setModel(AI_PROVIDER_DEFAULTS[next].model);
    setApiKey(sessionStorage.getItem(`${SESSION_KEY_PREFIX}${next}`) ?? '');
    setError(null);
  };

  const handleInstantGenerate = () => {
    setError(null);
    try {
      const generated = generateSmartHouseOffline(description);
      onApplyProject(generated, 'Instant Smart Generator');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to synthesize layout.');
    }
  };

  const handleAutoApiGenerate = async () => {
    setError(null);
    setLoading(true);
    try {
      if (rememberSession && apiKey.trim()) {
        sessionStorage.setItem(`${SESSION_KEY_PREFIX}${provider}`, apiKey.trim());
      } else {
        sessionStorage.removeItem(`${SESSION_KEY_PREFIX}${provider}`);
      }
      const generated = await generateHouseWithApi({
        provider,
        apiKey,
        model,
        description,
        customBaseUrl: provider === 'ollama' ? ollamaUrl : undefined,
      });
      onApplyProject(generated, `AI (${AI_PROVIDER_DEFAULTS[provider].label})`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI generation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPrompt = async () => {
    setError(null);
    try {
      const prompt = buildAiPromptTemplate(description);
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(true);
      window.setTimeout(() => setCopiedPrompt(false), 2600);
    } catch {
      setError('Could not access clipboard. Select and copy manually.');
    }
  };

  const handleImportPasted = () => {
    setError(null);
    try {
      const parsed = extractAndParseAiJson(pastedJson);
      onApplyProject(parsed, 'AI JSON Import');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid HouseMap JSON.');
    }
  };

  const providerCfg = AI_PROVIDER_DEFAULTS[provider];

  return (
    <div class="modal-backdrop" onClick={onClose}>
      <div class="modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div class="modal-header">
          <h2>✨ AI House Map Generator</h2>
          <button class="icon-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* Mode Tabs */}
        <div class="segmented modal-tabs">
          <button class={tab === 'instant' ? 'active' : ''} onClick={() => { setTab('instant'); setError(null); }}>
            ⚡ Instant Smart (Free)
          </button>
          <button class={tab === 'auto_api' ? 'active' : ''} onClick={() => { setTab('auto_api'); setError(null); }}>
            🤖 Auto AI API (BYOK)
          </button>
          <button class={tab === 'manual_prompt' ? 'active' : ''} onClick={() => { setTab('manual_prompt'); setError(null); }}>
            📋 Copy Prompt / Paste JSON
          </button>
        </div>

        {/* Shared House Description Input */}
        <div class="form-group">
          <label>Describe Your House (rooms, floors, dimensions, garage, patio, marla/ft/m)</label>
          <textarea
            rows={3}
            value={description}
            placeholder="e.g. 3 bedroom 2-story modern house with open kitchen, garage, home office, and backyard patio"
            onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)}
          />
          <div class="chip-row">
            {EXAMPLE_PROMPTS.map((ex, idx) => (
              <button
                key={idx}
                class="chip-btn"
                onClick={() => setDescription(ex)}
                title={ex}
              >
                Preset {idx + 1}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: INSTANT OFFLINE SMART GENERATOR */}
        {tab === 'instant' && (
          <div class="ai-tab-body">
            <p class="hint-box">
              Generates a complete multi-floor 2D &amp; 3D furnished floor plan instantly right inside your
              browser — <strong>100% offline, free, and no API key required</strong>. Recognizes bedrooms
              (e.g. 3BR / 3BHK), floors, baths, garage, office, patio, dimensions (<code>12x10m</code>,{' '}
              <code>40x30ft</code>), and <code>5/10 marla</code> or <code>1 kanal</code>.
            </p>
            <div class="modal-footer-row">
              <button class="btn-primary" onClick={handleInstantGenerate}>
                ⚡ Generate 2D &amp; 3D House Now
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: AUTOMATIC BYOK AI API */}
        {tab === 'auto_api' && (
          <div class="ai-tab-body">
            <div class="form-grid-2">
              <div class="form-group">
                <label>AI Provider</label>
                <select
                  value={provider}
                  onChange={(e) => handleProviderChange((e.target as HTMLSelectElement).value as AiProvider)}
                >
                  {(Object.keys(AI_PROVIDER_DEFAULTS) as AiProvider[]).map((key) => (
                    <option key={key} value={key}>
                      {AI_PROVIDER_DEFAULTS[key].label}
                    </option>
                  ))}
                </select>
              </div>
              <div class="form-group">
                <label>Model ID</label>
                <input
                  type="text"
                  value={model}
                  onInput={(e) => setModel((e.target as HTMLInputElement).value)}
                />
              </div>
            </div>

            {providerCfg.requiresKey ? (
              <div class="form-group">
                <label>Your API Key (stays only in your browser — never sent to any third-party server)</label>
                <input
                  type="password"
                  placeholder="Paste API key..."
                  value={apiKey}
                  onInput={(e) => setApiKey((e.target as HTMLInputElement).value)}
                />
                <label class="checkbox-row">
                  <input
                    type="checkbox"
                    checked={rememberSession}
                    onChange={(e) => setRememberSession((e.target as HTMLInputElement).checked)}
                  />
                  <span>Remember in this browser tab only (sessionStorage)</span>
                </label>
              </div>
            ) : (
              <div class="form-group">
                <label>Local Ollama Base URL</label>
                <input
                  type="text"
                  value={ollamaUrl}
                  onInput={(e) => setOllamaUrl((e.target as HTMLInputElement).value)}
                />
              </div>
            )}

            <p class="muted-text">{providerCfg.hint}</p>

            <div class="modal-footer-row">
              <button class="btn-primary" disabled={loading} onClick={() => void handleAutoApiGenerate()}>
                {loading ? 'Generating Floor Plan…' : '🤖 Auto Generate with AI'}
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: MANUAL COPY PROMPT / PASTE JSON */}
        {tab === 'manual_prompt' && (
          <div class="ai-tab-body">
            <p class="hint-box">
              <strong>Zero-cost manual workflow:</strong> 1) Click <em>Copy Prompt</em> and paste it into
              ChatGPT, Claude, Gemini, or Antigravity chat. 2) Paste the returned JSON below (markdown code
              fences are handled automatically) and load it into 2D &amp; 3D!
            </p>
            <div class="form-row">
              <button class="btn-secondary" onClick={() => void handleCopyPrompt()}>
                {copiedPrompt ? '✓ Prompt Copied!' : '📋 Step 1: Copy Schema Prompt for Any AI'}
              </button>
            </div>
            <div class="form-group">
              <label>Step 2: Paste AI JSON Response Here</label>
              <textarea
                rows={6}
                class="code-textarea"
                placeholder='Paste JSON (or ```json ... ``` block) returned by your AI...'
                value={pastedJson}
                onInput={(e) => setPastedJson((e.target as HTMLTextAreaElement).value)}
              />
            </div>
            <div class="modal-footer-row">
              <button
                class="btn-primary"
                disabled={!pastedJson.trim()}
                onClick={handleImportPasted}
              >
                Load AI Map into 2D &amp; 3D
              </button>
            </div>
          </div>
        )}

        {error && <div class="inline-error">{error}</div>}
      </div>
    </div>
  );
}
