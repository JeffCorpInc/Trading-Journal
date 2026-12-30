// ALADIN AI — Unified Zero-Dependency Localhost Provider Adapter
// Supports:
//   1. Google Gemini API (Free tier + Native Chart Vision)
//   2. Ollama / LM Studio (100% Offline Local LLM)
//   3. Groq / OpenRouter / OpenAI-Compatible API
//   4. Built-In Deterministic Quant Engine (Always works offline with zero setup)

import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_AI_SETTINGS = {
  provider: 'gemini', // 'gemini' | 'ollama' | 'openai_compat' | 'quant'
  geminiApiKey: '',
  geminiModel: 'gemini-3-flash-preview',
  ollamaUrl: 'http://127.0.0.1:11434',
  ollamaModel: 'qwen2.5:7b',
  compatBaseUrl: 'https://api.groq.com/openai/v1',
  compatApiKey: '',
  compatModel: 'llama-3.3-70b-versatile',
  enableVision: true,
  soundEnabled: true,
  soundTrack: 'midnight-piano',
  soundVolume: 0.28,
  customAudioFile: '',
  customAudioName: '',
};

const GEMINI_FALLBACK_MODELS = [
  'gemini-3-flash-preview',
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

function maskKey(key = '') {
  const clean = String(key || '').trim();
  if (!clean) return '';
  if (clean.length <= 8) return '••••••••';
  return `${clean.slice(0, 4)}••••${clean.slice(-4)}`;
}

export function maskAiSettingsForClient(settings = {}) {
  const merged = { ...DEFAULT_AI_SETTINGS, ...settings };
  return {
    provider: merged.provider,
    geminiModel: merged.geminiModel,
    hasGeminiKey: Boolean(merged.geminiApiKey?.trim()),
    geminiKeyPreview: maskKey(merged.geminiApiKey),
    ollamaUrl: merged.ollamaUrl,
    ollamaModel: merged.ollamaModel,
    compatBaseUrl: merged.compatBaseUrl,
    compatModel: merged.compatModel,
    hasCompatKey: Boolean(merged.compatApiKey?.trim()),
    compatKeyPreview: maskKey(merged.compatApiKey),
    enableVision: Boolean(merged.enableVision),
    soundEnabled: Boolean(merged.soundEnabled),
    soundTrack: merged.soundTrack || 'midnight-piano',
    soundVolume: Number.isFinite(Number(merged.soundVolume))
      ? Number(merged.soundVolume)
      : 0.28,
    customAudioFile: merged.customAudioFile || '',
    customAudioName: merged.customAudioName || '',
  };
}

export function loadAttachedImagesBase64(screenshots = [], screenshotsDir = '') {
  if (!Array.isArray(screenshots) || !screenshots.length || !screenshotsDir) return [];
  const results = [];
  const seen = new Set();
  for (const entry of screenshots.slice(0, 4)) {
    try {
      const rawRef =
        typeof entry === 'string'
          ? entry
          : entry?.filename || entry?.url || '';
      const filename = path.basename(String(rawRef || '').trim());
      if (!filename || seen.has(filename)) continue;
      seen.add(filename);
      const fullPath = path.join(screenshotsDir, filename);
      if (!fs.existsSync(fullPath)) continue;
      const stat = fs.statSync(fullPath);
      if (stat.size > 8 * 1024 * 1024) continue; // skip oversized >8MB images
      const ext = path.extname(filename).toLowerCase();
      const mimeType =
        ext === '.jpg' || ext === '.jpeg'
          ? 'image/jpeg'
          : ext === '.webp'
          ? 'image/webp'
          : ext === '.gif'
          ? 'image/gif'
          : 'image/png';
      const data = fs.readFileSync(fullPath).toString('base64');
      results.push({
        mimeType,
        data,
        filename,
        name: (typeof entry === 'object' && entry?.name) || filename,
        url: `/uploads/${filename}`,
      });
    } catch {
      // ignore unreadable screenshot
    }
  }
  return results;
}

export async function listOllamaModels(ollamaUrl = 'http://127.0.0.1:11434') {
  const base = String(ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(`${base}/api/tags`, { signal: controller.signal });
    if (!res.ok) throw new Error(`Ollama returned HTTP ${res.status}`);
    const data = await res.json();
    const models = Array.isArray(data.models)
      ? data.models.map((m) => m.name).filter(Boolean)
      : [];
    return { ok: true, models };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error:
        err.name === 'AbortError'
          ? 'Could not reach Ollama at ' + base + ' (timed out).'
          : err.message,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function testAiProvider(settings = {}) {
  const merged = { ...DEFAULT_AI_SETTINGS, ...settings };
  const start = Date.now();

  if (merged.provider === 'quant') {
    return {
      ok: true,
      provider: 'quant',
      model: 'ALADIN Built-In Quant Engine',
      latencyMs: Date.now() - start,
      message: 'Offline Quant Engine is active — works 100% locally with zero API key.',
    };
  }

  if (merged.provider === 'gemini') {
    const key = String(merged.geminiApiKey || '').trim();
    if (!key) {
      return {
        ok: false,
        provider: 'gemini',
        message: 'Add your free Google AI Studio Gemini API key first (aistudio.google.com).',
      };
    }
    const model = merged.geminiModel || 'gemini-3-flash-preview';
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(key)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'Reply with OK in two words.' }] }],
          generationConfig: { maxOutputTokens: 128 },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || `Gemini HTTP ${res.status}`);
      }
      return {
        ok: true,
        provider: 'gemini',
        model,
        latencyMs: Date.now() - start,
        message: `Connected to ${model} (${Date.now() - start}ms). Vision & streaming ready.`,
      };
    } catch (err) {
      return { ok: false, provider: 'gemini', message: err.message };
    }
  }

  if (merged.provider === 'ollama') {
    const base = String(merged.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
    const tags = await listOllamaModels(base);
    if (!tags.ok) {
      return {
        ok: false,
        provider: 'ollama',
        message: `Ollama is not reachable at ${base}. Start Ollama on your PC and try again.`,
      };
    }
    const chosen = merged.ollamaModel || tags.models[0] || 'qwen2.5:7b';
    const hasModel = tags.models.some((m) => m === chosen || m.startsWith(chosen + ':'));
    return {
      ok: true,
      provider: 'ollama',
      model: chosen,
      models: tags.models,
      latencyMs: Date.now() - start,
      message: hasModel
        ? `Ollama online with "${chosen}" (${tags.models.length} local model(s) detected).`
        : `Ollama online, but "${chosen}" wasn't found. Run "ollama pull ${chosen}" or pick an installed model.`,
    };
  }

  if (merged.provider === 'openai_compat') {
    const base = String(merged.compatBaseUrl || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
    const key = String(merged.compatApiKey || '').trim();
    const model = merged.compatModel || 'llama-3.3-70b-versatile';
    try {
      const headers = { 'Content-Type': 'application/json' };
      if (key) headers.Authorization = `Bearer ${key}`;
      const res = await fetch(`${base}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'Say OK.' }],
          max_tokens: 12,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error?.message || `Endpoint HTTP ${res.status}`);
      }
      return {
        ok: true,
        provider: 'openai_compat',
        model,
        latencyMs: Date.now() - start,
        message: `Connected to ${model} (${Date.now() - start}ms).`,
      };
    } catch (err) {
      return { ok: false, provider: 'openai_compat', message: err.message };
    }
  }

  return { ok: false, message: 'Unknown AI provider.' };
}

/**
 * Built-In Offline ALADIN Quant Engine — produces rich, data-grounded coaching
 * immediately even before the user configures Gemini / Ollama / Groq.
 */
function buildOfflineQuantReply({ dossier, userMessage, topicTags = [], mood = '' }) {
  const q = String(userMessage || '').toLowerCase();
  const k = dossier.kpis || {};
  const b = dossier.breakdowns || {};
  const topSess = b.bySession?.[0];
  const worstSess = [...(b.bySession || [])].sort((a, c) => a.net - c.net)[0];
  const topPair = b.byAsset?.[0];
  const worstPair = [...(b.byAsset || [])].sort((a, c) => a.net - c.net)[0];
  const topModel = b.byModel?.[0];
  const topNar = b.byNarrative?.[0];
  const bestDay = b.byWeekday?.[0];
  const worstDay = [...(b.byWeekday || [])].sort((a, c) => a.net - c.net)[0];

  const lines = [];

  if (mood === 'tilted' || mood === 'tired') {
    lines.push(
      `> Take a slow breath first. Step back from the last tick — your numbers are just calm feedback, never a verdict on you as a trader.`
    );
    lines.push('');
  }

  if (k.totalTrades === 0) {
    lines.push(
      `### ALADIN Quant Diagnostic (${dossier.accountName})`,
      `There are no trades inside the current filter scope (\`${dossier.scope}\`). Switch scope to **All Time** or log/sync trades to unlock deep statistical coaching.`
    );
    return lines.join('\n');
  }

  const isWin = (r) => ['w', 'win'].includes(String(r || '').trim().toLowerCase());
  const isLoss = (r) => ['l', 'loss'].includes(String(r || '').trim().toLowerCase());
  const recentWins = (dossier.recentTrades || []).filter((t) => isWin(t.result)).slice(0, 3);
  const recentLosses = (dossier.recentTrades || []).filter((t) => isLoss(t.result)).slice(0, 3);

  const wantsPsych =
    topicTags.includes('psychology') ||
    q.includes('emotion') ||
    q.includes('psych') ||
    q.includes('tilt') ||
    q.includes('revenge');
  const wantsLeak =
    topicTags.includes('losses') ||
    q.includes('leak') ||
    q.includes('bleed') ||
    q.includes('mistake') ||
    q.includes('loss');
  const wantsProp =
    topicTags.includes('risk') ||
    q.includes('prop') ||
    q.includes('drawdown') ||
    q.includes('ftmo') ||
    q.includes('risk') ||
    q.includes('fee');
  const wantsAttached = Boolean(dossier.attachedTrade);

  if (wantsAttached) {
    const t = dossier.attachedTrade;
    lines.push(`### Trade Deep-Dive: ${t.cite}`);
    lines.push(
      `| Field | Value |\n| :--- | :--- |\n| **Result / P&L** | ${t.result || '-'} · \`${t.pnlFormatted}\` (Target \`${t.targetRR ?? '-'}R\` vs Achieved \`${t.rrAchieved ?? '-'}R\`) |\n| **Setup** | ${t.side || '-'} · ${t.session || 'Unassigned'} · ${t.narrative || 'No narrative'} · ${t.entryModel || 'No model'} |\n| **Costs** | Commission \`$${Number(t.commission || 0).toFixed(2)}\` · Swap \`$${Number(t.swap || 0).toFixed(2)}\` |\n| **Emotions** | ${t.emotions || '_Not logged_'} |`
    );
    if (t.keyTakeAway) lines.push(`\n**Your Take-Away:** _"${t.keyTakeAway}"_`);
    if (t.targetRR && t.rrAchieved && t.rrAchieved > 0 && t.rrAchieved < t.targetRR * 0.8) {
      lines.push(
        `\n- **Execution Note:** You captured **${Math.round(
          (t.rrAchieved / t.targetRR) * 100
        )}%** of your planned Target RR (\`${t.rrAchieved}R\` vs \`${t.targetRR}R\`). Check if early profit-taking left A+ runners behind.`
      );
    }
    if (t.screenshotsCount > 0) {
      lines.push(
        `- **Chart Screenshot Detected (${t.screenshotsCount}):** Connect **Google Gemini (Free API)** in **ALADIN Settings** to unlock full visual chart inspection on this screenshot.`
      );
    }
  } else if (wantsPsych) {
    lines.push(`### Psychology & Tilt Decoder — ${dossier.accountName}`);
    lines.push(
      `Across **${k.totalTrades} trades**, your current streak is \`${k.currentStreak}\` (max win streak \`${k.maxWinStreak}\`, max loss streak \`${k.maxLossStreak}\`).`
    );
    if ((b.emotionInsights || []).length > 0) {
      lines.push(`\n#### Logged Emotion Impact`);
      lines.push(`| State Keyword | Trades | Win Rate | Net Impact |\n| :--- | :---: | :---: | :---: |`);
      for (const e of b.emotionInsights) {
        lines.push(`| **${e.keyword}** (${e.group}) | ${e.count} | ${e.winRate}% | \`${e.net > 0 ? '+' : ''}${e.net}\` |`);
      }
    } else {
      lines.push(`\n- Start adding short 2–3 word emotional tags (e.g., \`Calm\`, \`Hesitant\`, \`FOMO\`) in the **Emotions** field so ALADIN can correlate mood directly with P&L.`);
    }
    lines.push(
      `\n#### Post-Loss Resilience (Revenge Check)`,
      `- Trades taken immediately after a loss: **${k.postLossCount}** · Net result: \`${k.postLossNet > 0 ? '+' : ''}${k.postLossNet}\`${k.postLossNet < 0 ? ' *(Warning: momentum leaks right after a red trade — enforce a 15-minute cooldown)*' : ' *(Strong composure after red trades)*'}.`
    );
  } else if (wantsLeak) {
    lines.push(`### Leak & Bleeding Audit — ${dossier.accountName}`);
    lines.push(
      `- **Overall Baseline:** Net \`${k.netFormatted}\` · Win Rate \`${k.winRate}%\` · Profit Factor \`${k.profitFactor}\` · Edge Score \`${dossier.overallScore}/100 (${dossier.grade})\`.`
    );
    if (worstSess && worstSess.net < 0) {
      lines.push(`- **Weakest Killzone:** **${worstSess.key}** (\`${worstSess.net}\`, ${worstSess.winRate}% WR across ${worstSess.count}t${worstSess.count < 10 ? ' — small sample' : ''}).`);
    }
    if (worstDay && worstDay.net < 0) {
      lines.push(`- **Weakest Weekday:** **${worstDay.key}** (\`${worstDay.net}\`, ${worstDay.winRate}% WR across ${worstDay.count}t).`);
    }
    if (worstPair && worstPair.net < 0) {
      lines.push(`- **Drag Asset:** **${worstPair.key}** (\`${worstPair.net}\` across ${worstPair.count}t).`);
    }
    if (recentLosses.length > 0) {
      lines.push(`\n#### Recent Losses to Review`);
      for (const l of recentLosses) {
        lines.push(`- ${l.cite} — \`${l.val}\` (${l.session || 'No session'} · ${l.emotions || 'No emotion logged'})`);
      }
    }
  } else if (wantsProp) {
    const passConsistency = k.bestDayPct <= 35;
    const passDd = k.maxDrawdownPct <= 8;
    const verdict = passConsistency && passDd && k.netMetric > 0 ? 'PASS' : k.netMetric > 0 ? 'CAUTION' : 'FAIL';
    lines.push(`### Prop-Firm Risk Verdict: **${verdict}** — ${dossier.accountName}`);
    lines.push(
      `| Rule Check | Your Metric | Prop Benchmark | Status |\n| :--- | :---: | :---: | :---: |\n| **Consistency (Best Day %)** | \`${k.bestDayPct}%\` | <= 35% | ${passConsistency ? 'Pass' : 'Review'} |\n| **Max Drawdown** | \`${k.maxDrawdownPct}%\` | <= 8–10% | ${passDd ? 'Pass' : 'Review'} |\n| **Green Days Ratio** | \`${k.greenDaysPct}%\` | >= 50% | ${k.greenDaysPct >= 50 ? 'Pass' : 'Review'} |\n| **Broker Fees (Comm + Swap)** | \`$${Math.abs(k.totalFees || 0).toFixed(2)}\` | Minimize drag | Gross \`$${Number(k.grossDollars || 0).toFixed(2)}\` → Net \`$${Number(k.netDollars || 0).toFixed(2)}\` |`
    );
  } else {
    // Comprehensive A+ Playbook & Overview Brief
    lines.push(`### ALADIN Sanctuary Brief — ${dossier.accountName}`);
    lines.push(
      `**Edge Score:** \`${dossier.overallScore}/100 (${dossier.grade})\` · **Style:** *${dossier.archetype?.name}* — ${dossier.archetype?.tagline}`
    );
    lines.push(
      `\n| Core Metric | Value | Breakdown |\n| :--- | :---: | :--- |\n| **Net Performance** | \`${k.netFormatted}\` | ${k.wins}W / ${k.losses}L / ${k.breakevens}BE (${k.winRate}% WR) |\n| **Profit Factor & Expectancy** | \`${k.profitFactor}\` / \`${k.expectancyFormatted}\` | Payoff Ratio \`${k.payoffRatio}:1\` |\n| **Best Killzone & Pair** | **${topSess?.key || '-'}** · **${topPair?.key || '-'}** | Best weekday: **${bestDay?.key || '-'}** |\n| **Top Narrative / Model** | **${topNar?.key || '-'}** | **${topModel?.key || '-'}** |`
    );
    if (recentWins.length > 0) {
      lines.push(`\n#### Standout Recent Executions`);
      for (const w of recentWins) {
        lines.push(`- ${w.cite} — \`${w.val}\` (${w.session || 'Unassigned'} · ${w.model || w.narrative || 'Logged setup'})`);
      }
    }
  }

  // Actionable Rules Footer
  lines.push(`\n### Actionable Rules to Pin`);
  lines.push(
    `1. **Double down on your core window:** Concentrate risk during **${topSess?.key || 'your highest-WR killzone'}** on **${topPair?.key || 'your top pair'}**${topModel ? ` using **${topModel.key}**` : ''}.`
  );
  if (worstSess && worstSess.net < 0) {
    lines.push(
      `2. **Eliminate your primary leak:** Sit on your hands or cut size by 50% during **${worstSess.key}** until expectancy turns positive.`
    );
  } else {
    lines.push(
      `2. **Protect target capture:** Keep letting A+ setups reach planned DOL${k.avgRrCapturePct ? ` (currently capturing ${k.avgRrCapturePct}% of Target RR)` : ''}.`
    );
  }
  lines.push(
    `3. **Journal every emotional state:** Maintain \`>= 90%\` journal completeness (currently \`${k.journalCompletenessPct}%\`) so emotional leaks stay visible before they compound.`
  );
  lines.push(
    `\n---\n*Running on **Built-In Offline Quant Mode**. Open **ALADIN Settings** (gear icon) to connect **Google Gemini (Free API + Chart Vision)**, **Offline Ollama**, or **Groq** for full conversational AI coaching.*`
  );

  return lines.join('\n');
}

export async function streamAladinReply({
  settings = {},
  systemPrompt = '',
  dossier = {},
  history = [],
  userMessage = '',
  topicTags = [],
  mood = '',
  attachedImages = [],
  onChunk,
  signal,
}) {
  const merged = { ...DEFAULT_AI_SETTINGS, ...settings };
  const dossierBlock = `\n\nVERIFIED_TRADING_DOSSIER_JSON:\n${JSON.stringify(dossier)}`;
  const fullSystem = `${systemPrompt}${dossierBlock}`;

  // Determine whether we must use offline quant engine
  const useQuant =
    merged.provider === 'quant' ||
    (merged.provider === 'gemini' && !String(merged.geminiApiKey || '').trim()) ||
    (merged.provider === 'openai_compat' &&
      !String(merged.compatApiKey || '').trim() &&
      !String(merged.compatBaseUrl || '').includes('127.0.0.1') &&
      !String(merged.compatBaseUrl || '').includes('localhost'));

  if (useQuant) {
    const reply = buildOfflineQuantReply({ dossier, userMessage, topicTags, mood });
    // Smooth calm token pacing for the Sanctuary UI
    const chunks = reply.match(/.{1,36}(\s|$)|.{1,36}/gs) || [reply];
    for (const part of chunks) {
      if (signal?.aborted) break;
      onChunk(part);
      await new Promise((r) => setTimeout(r, 12));
    }
    return {
      fullText: reply,
      modelUsed: 'ALADIN Quant Engine (Offline)',
      usedFallback: merged.provider !== 'quant',
    };
  }

  // --- Mode A: Google Gemini API (SSE Streaming + Native Vision + Auto-Fallback on 503/429/404) ---
  if (merged.provider === 'gemini') {
    const key = String(merged.geminiApiKey).trim();
    const preferredModel = merged.geminiModel || 'gemini-3-flash-preview';
    const candidateModels = Array.from(
      new Set([preferredModel, ...GEMINI_FALLBACK_MODELS])
    );

    const contents = [];
    for (const msg of history.slice(-12)) {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(msg.content || '') }],
      });
    }
    const userParts = [{ text: String(userMessage || '') }];
    if (merged.enableVision && attachedImages.length > 0) {
      for (const img of attachedImages) {
        userParts.push({
          inline_data: { mime_type: img.mimeType, data: img.data },
        });
      }
    }
    contents.push({ role: 'user', parts: userParts });

    const reqBody = JSON.stringify({
      system_instruction: { parts: [{ text: fullSystem }] },
      contents,
      generationConfig: { temperature: 0.45, maxOutputTokens: 4096 },
    });

    let activeRes = null;
    let activeModel = preferredModel;
    let lastError = 'Gemini API request failed.';

    for (const candidate of candidateModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        candidate
      )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(key)}`;

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: reqBody,
        signal,
      });

      if (res.ok) {
        activeRes = res;
        activeModel = candidate;
        break;
      }

      const errText = await res.text();
      let msg = `Gemini API error (${res.status})`;
      try {
        msg = JSON.parse(errText)?.error?.message || msg;
      } catch {
        // keep default
      }
      lastError = `${candidate}: ${msg}`;

      // Retry next latest Gemini 3 model only on temporary high demand (503), rate limit (429), or retired model (404)
      if (![404, 429, 500, 503].includes(res.status)) {
        throw new Error(msg);
      }
    }

    if (!activeRes) {
      throw new Error(lastError);
    }

    const reader = activeRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          const parts = parsed?.candidates?.[0]?.content?.parts || [];
          for (const p of parts) {
            // Skip internal Gemini 3 thinking tokens so only clean coaching text streams
            if (p.text && !p.thought) {
              fullText += p.text;
              onChunk(p.text);
            }
          }
        } catch {
          // ignore partial JSON chunk
        }
      }
    }
    return {
      fullText,
      modelUsed: activeModel,
      usedFallback: activeModel !== preferredModel,
    };
  }

  // --- Mode B: Ollama (100% Offline Local Streaming) ---
  if (merged.provider === 'ollama') {
    const base = String(merged.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
    const model = merged.ollamaModel || 'qwen2.5:7b';
    const messages = [{ role: 'system', content: fullSystem }];
    for (const msg of history.slice(-10)) {
      messages.push({ role: msg.role === 'assistant' ? 'assistant' : 'user', content: String(msg.content || '') });
    }
    const finalMsg = { role: 'user', content: String(userMessage || '') };
    if (merged.enableVision && attachedImages.length > 0) {
      finalMsg.images = attachedImages.map((img) => img.data);
    }
    messages.push(finalMsg);

    const res = await fetch(`${base}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: true }),
      signal,
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Ollama error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        const clean = line.trim();
        if (!clean) continue;
        try {
          const parsed = JSON.parse(clean);
          const text = parsed?.message?.content || '';
          if (text) {
            fullText += text;
            onChunk(text);
          }
        } catch {
          // ignore
        }
      }
    }
    return { fullText, modelUsed: `Ollama · ${model}`, usedFallback: false };
  }

  // --- Mode C: Groq / OpenRouter / LM Studio / OpenAI-Compatible ---
  const base = String(merged.compatBaseUrl || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
  const key = String(merged.compatApiKey || '').trim();
  const model = merged.compatModel || 'llama-3.3-70b-versatile';
  const messages = [{ role: 'system', content: fullSystem }];
  for (const msg of history.slice(-12)) {
    messages.push({ role: msg.role === 'assistant' ? 'assistant' : 'user', content: String(msg.content || '') });
  }
  if (merged.enableVision && attachedImages.length > 0) {
    const contentParts = [{ type: 'text', text: String(userMessage || '') }];
    for (const img of attachedImages) {
      contentParts.push({
        type: 'image_url',
        image_url: { url: `data:${img.mimeType};base64,${img.data}` },
      });
    }
    messages.push({ role: 'user', content: contentParts });
  } else {
    messages.push({ role: 'user', content: String(userMessage || '') });
  }

  const headers = { 'Content-Type': 'application/json' };
  if (key) headers.Authorization = `Bearer ${key}`;

  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ model, messages, stream: true, temperature: 0.45 }),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text();
    let msg = `AI endpoint error (${res.status})`;
    try {
      msg = JSON.parse(errText)?.error?.message || msg;
    } catch {
      // ignore
    }
    throw new Error(msg);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        const delta = parsed?.choices?.[0]?.delta?.content || '';
        if (delta) {
          fullText += delta;
          onChunk(delta);
        }
      } catch {
        // ignore
      }
    }
  }
  return { fullText, modelUsed: model, usedFallback: false };
}
