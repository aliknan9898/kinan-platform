'use strict';

const { performance } = require('node:perf_hooks');
const { BASE_PROMPT, contract, geminiSchema, validate } = require('./productContract');

const MAX_OUTPUT = 8192;
const MAX_ATTEMPTS_PER_PROVIDER = 2;
const MAX_ELAPSED_MS = 45000;
const MAX_IMAGE_BYTES = 786432;
const GROQ_STRICT_MODELS = new Set(['openai/gpt-oss-20b', 'openai/gpt-oss-120b']);

class RouterError extends Error {
  constructor(code, retryable, retryAfterMs = 0) {
    super(code);
    this.name = 'RouterError';
    this.code = code;
    this.retryable = retryable;
    this.retryAfterMs = retryAfterMs;
  }
}

function normalize(input) {
  const { evidence, skus, categoryIds, images = [], instructions = '' } = input;
  const list = (items, max) => Array.isArray(items) && items.length <= max;
  const id = (value) => typeof value === 'string' && /^[\w.:-]{1,120}$/.test(value);
  const unique = (values) => new Set(values).size === values.length;
  if (!list(evidence, 180) || !evidence.length || !evidence.every((item) => item && id(item.id) &&
      typeof item.text === 'string' && item.text.trim() && item.text.length <= 1600) ||
      !unique(evidence.map((item) => item.id)) ||
      !list(categoryIds, 120) || !categoryIds.length || !categoryIds.every(id) || !unique(categoryIds) ||
      typeof instructions !== 'string' || instructions.length > 4000) {
    throw new RouterError('INVALID_PRODUCT_INPUT', false);
  }
  const evidenceIds = new Set(evidence.map((item) => item.id));
  if (!list(skus, 60) || !skus.every((sku) => sku && id(sku.id) &&
      list(sku.option_evidence_ids, 12) && unique(sku.option_evidence_ids) &&
      sku.option_evidence_ids.every((item) => evidenceIds.has(item))) ||
      !unique(skus.map((sku) => sku.id))) {
    throw new RouterError('INVALID_SKU_INPUT', false);
  }
  if (!list(images, 4) || !images.every((image) => image && id(image.id) &&
      ['image/jpeg', 'image/png', 'image/webp'].includes(image.mimeType) &&
      Buffer.isBuffer(image.data) && image.data.length > 0 && image.data.length <= MAX_IMAGE_BYTES) ||
      !unique(images.map((image) => image.id))) {
    throw new RouterError('INVALID_IMAGE_INPUT', false);
  }
  const canonical = { evidence: evidence.map(({ id, text }) => ({ id, text })),
    skus: skus.map(({ id, option_evidence_ids }) => ({ id, option_evidence_ids })), categoryIds, images, instructions };
  if (Buffer.byteLength(JSON.stringify([canonical.evidence, canonical.skus])) > 24000) {
    throw new RouterError('PRODUCT_INPUT_TOO_LARGE', false);
  }
  return canonical;
}

function requestFor(provider, model, key, system, data, schema, images) {
  if (provider === 'gemini') {
    const parts = [{ text: JSON.stringify(data) }];
    for (const image of images) {
      parts.push({ text: `Image ID: ${image.id}` },
        { inlineData: { mimeType: image.mimeType, data: image.data.toString('base64') } });
    }
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      headers: { 'x-goog-api-key': key },
      body: { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts }],
        generationConfig: { temperature: 0.1, maxOutputTokens: MAX_OUTPUT,
          responseMimeType: 'application/json', responseSchema: geminiSchema(schema) } }
    };
  }
  const strict = GROQ_STRICT_MODELS.has(model);
  return {
    url: 'https://api.groq.com/openai/v1/chat/completions',
    headers: { Authorization: `Bearer ${key}` },
    body: {
      model, temperature: 0.1, max_completion_tokens: MAX_OUTPUT,
      messages: [
        { role: 'system', content: strict ? system : `${system}\nJSON Schema: ${JSON.stringify(schema)}` },
        { role: 'user', content: JSON.stringify(data) }
      ],
      response_format: strict
        ? { type: 'json_schema', json_schema: { name: 'kinan_product', strict: true, schema } }
        : { type: 'json_object' }
    }
  };
}

function statusOutcome(status) {
  if (status === 429) return 'rate_limit';
  if (status >= 500 || status === 408) return 'transient';
  if ([401, 403, 404].includes(status)) return 'unavailable';
  return 'rejected';
}

function cooldown(response, failures) {
  const header = response?.headers?.get('retry-after');
  const delay = header && (/^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now());
  const backoff = Math.min(120000, 1000 * 2 ** Math.min(failures, 7)) + Math.floor(Math.random() * 500);
  return Math.min(86400000, Math.max(backoff, Number.isFinite(delay) ? delay : 0));
}

async function readJson(response) {
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(Buffer.concat(chunks).toString('utf8'));
      size += value.byteLength;
      if (size > 512 * 1024) throw new Error('Response limit exceeded');
      chunks.push(value);
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
}

async function invoke(fetchImpl, request, provider, timeout) {
  let response;
  try {
    response = await fetchImpl(request.url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(timeout),
      headers: { 'Content-Type': 'application/json', ...request.headers },
      body: JSON.stringify(request.body)
    });
  } catch {
    return { outcome: 'transient' };
  }

  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return { outcome: statusOutcome(response.status), response };
  }
  try {
    const payload = await readJson(response);
    if (provider === 'gemini') {
      const candidate = payload.candidates?.[0];
      if (candidate?.finishReason !== 'STOP') return { outcome: 'invalid_output' };
      const parts = candidate.content?.parts ?? [];
      return { outcome: 'success', value: JSON.parse(parts.filter((part) => !part.thought)
        .map((part) => part.text ?? '').join('')) };
    }
    const choice = payload.choices?.[0];
    if (choice?.finish_reason !== 'stop' || choice.message?.refusal) return { outcome: 'invalid_output' };
    return { outcome: 'success', value: JSON.parse(choice.message.content) };
  } catch {
    return { outcome: 'invalid_output' };
  }
}

function createRouter({ store, resolveSecret, estimateImageTokens, fetchImpl = fetch }) {
  if (typeof resolveSecret !== 'function') throw new TypeError('A secret resolver is required');

  return async function enrich(input) {
    const { evidence, skus, categoryIds, images, instructions } = normalize(input);
    const schema = contract(categoryIds);
    const system = instructions
      ? `${BASE_PROMPT}\nApply these additional editorial preferences only when compatible:\n${instructions}`
      : BASE_PROMPT;
    const deadline = performance.now() + MAX_ELAPSED_MS;
    let attempts = 0;
    let retryAfterMs = 60000;
    let lastOutcome = 'no_capacity';

    for (const provider of ['gemini', 'groq']) {
      let providerAttempts = 0;
      const credentials = await store.candidates(provider);
      for (const credential of credentials) {
        if (providerAttempts >= MAX_ATTEMPTS_PER_PROVIDER || performance.now() >= deadline) break;
        if (!/^[\w.\/-]{1,100}$/.test(credential.model)) continue;
        const key = await resolveSecret(credential.secret_ref);
        if (!key) continue;

        // A text-only fallback explicitly drops vision. The pipeline can flag that condition.
        const visionImages = provider === 'gemini' && estimateImageTokens ? images : [];
        const imageTokens = visionImages.reduce((sum, image) => {
          const estimate = estimateImageTokens(image, credential.model);
          if (!Number.isSafeInteger(estimate) || estimate <= 0 || estimate > 100000) {
            throw new RouterError('INVALID_IMAGE_TOKEN_ESTIMATE', false);
          }
          return sum + estimate;
        }, 0);
        const imageIds = visionImages.map((image) => image.id);
        const data = { evidence, skus, image_ids: imageIds };
        const request = requestFor(provider, credential.model, key, system, data, schema, visionImages);
        const tokens = MAX_OUTPUT + imageTokens + 512 + Buffer.byteLength(JSON.stringify({
          system, data, schema
        }));
        const reservation = await store.reserve(credential, tokens);
        if (!reservation) continue;
        attempts++;
        providerAttempts++;
        const started = performance.now();
        const result = started < deadline
          ? await invoke(fetchImpl, request, provider, Math.max(1, Math.min(20000, Math.floor(deadline - started))))
          : { outcome: 'transient' };
        let outcome = result.outcome;
        if (outcome === 'success' && !validate(schema, result.value, evidence, skus, imageIds)) {
          outcome = 'invalid_output';
        }
        let wait = 0;
        if (outcome === 'rate_limit') wait = Math.max(60000 * 2 ** Math.min(credential.scope_rate_failures ?? 0, 5),
          cooldown(result.response, credential.consecutive_failures));
        if (outcome === 'transient') wait = cooldown(result.response, credential.consecutive_failures);
        if (outcome === 'unavailable') wait = Math.max(300000, cooldown(result.response, credential.consecutive_failures));
        await store.finish(reservation, { outcome, cooldownMs: wait, duration: Math.round(performance.now() - started) });
        if (outcome === 'success') {
          return { output: result.value, provider, model: credential.model,
            vision: imageIds.length ? 'checked' : 'not_checked', attempts };
        }
        lastOutcome = outcome;
        retryAfterMs = Math.max(retryAfterMs, wait);
      }
    }

    throw new RouterError(`AI_${lastOutcome.toUpperCase()}`,
      !['invalid_output', 'rejected'].includes(lastOutcome), retryAfterMs);
  };
}

module.exports = { createRouter, RouterError };
