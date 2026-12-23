'use strict';

const sharp = require('sharp');

const MAX_INPUT_BYTES = 8 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 786432;
const MAX_PIXELS = 12000000;
const idPattern = /^[\w.:-]{1,120}$/u;
const normalize = (text) => text.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim();

const RISK_TERMS = [
  ['suspected_counterfeit', /高仿|一比一复刻|counterfeit|fake\s+brand|ماركة\s+مقلدة/iu],
  ['battery', /锂电池|电池|\bbatter(?:y|ies)\b|\blithium\b|بطاري[ةات]/iu],
  ['liquid', /液体|香水|\bliquid\b|\bperfume\b|سوائل|عطر/iu],
  ['restricted_goods', /违禁品|危险化学品|prohibited\s+goods|hazardous\s+chemical|مواد\s+محظورة/iu]
];
const FILLER = /包邮|免邮|爆款|热卖|限时优惠|限时折扣|特价促销|\d{4}年新款|free\s+shipping|hot\s+sale/giu;
const safeRawText = (value) => typeof value === 'string' ? value.normalize('NFKC') : '';
const clean = (text) => safeRawText(text).replace(/<[^>]*>/gu, ' ').replace(FILLER, ' ').replace(/\s+/gu, ' ').trim();
const flag = (code, severity = 'warning') => ({ code, severity });

async function toWebP(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0 || buffer.length > MAX_INPUT_BYTES) {
    throw new Error('IMAGE_BYTES_OUT_OF_RANGE');
  }
  const image = sharp(buffer, { limitInputPixels: MAX_PIXELS, failOn: 'warning' });
  const metadata = await image.metadata();
  if (!['jpeg', 'png', 'webp'].includes(metadata.format) || (metadata.pages ?? 1) !== 1) {
    throw new Error('UNSUPPORTED_IMAGE');
  }
  const webp = await image.rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 76 }).toBuffer();
  if (webp.length > MAX_OUTPUT_BYTES) throw new Error('IMAGE_OUTPUT_TOO_LARGE');
  return webp;
}

function readSource(raw, rules) {
  const title = clean(raw.title).slice(0, 300);
  const fragments = Array.isArray(raw.facts) ? raw.facts : [];
  const variants = Array.isArray(raw.skus) ? raw.skus : [];
  const assets = Array.isArray(raw.image_ids) ? raw.image_ids : [];
  const flags = [];
  if (!title) flags.push(flag('missing_title', 'critical'));
  if (!Number.isSafeInteger(raw.price_minor) || raw.price_minor <= 0 ||
      typeof raw.currency !== 'string' || !/^[A-Z]{3}$/.test(raw.currency)) flags.push(flag('invalid_price', 'critical'));
  if (!assets.length) flags.push(flag('missing_images', 'critical'));
  if (assets.length > 12 || assets.some((id) => !idPattern.test(id) || typeof id !== 'string') ||
      new Set(assets).size !== assets.length) flags.push(flag('invalid_image_ids', 'critical'));
  const evidence = title ? [{ id: 'title', text: title }] : [];
  const allText = [safeRawText(raw.title), safeRawText(raw.description)];
  if (fragments.length > 25 || variants.length > 30) flags.push(flag('source_too_large', 'critical'));
  if (typeof raw.description === 'string' && raw.description.length > 1600) flags.push(flag('description_truncated'));
  const description = clean(raw.description).slice(0, 1600);
  if (description) evidence.push({ id: 'description', text: description });
  for (const [index, fact] of fragments.slice(0, 25).entries()) {
    allText.push(safeRawText(fact));
    const text = clean(fact).slice(0, 600);
    if (text) evidence.push({ id: `fact:${index}`, text });
  }
  const skus = [];
  for (const [index, variant] of variants.slice(0, 30).entries()) {
    if (!variant || typeof variant.id !== 'string' || !idPattern.test(variant.id) ||
        !Array.isArray(variant.options) || variant.options.length > 8 ||
        variant.options.some((option) => typeof option !== 'string' || !clean(option) || option.length > 120)) {
      flags.push(flag('invalid_sku', 'critical'));
      continue;
    }
    const option_evidence_ids = variant.options.map((option, position) => {
      allText.push(safeRawText(option));
      const id = `sku:${index}:${position}`;
      evidence.push({ id, text: clean(option) });
      return id;
    });
    skus.push({ id: variant.id, option_evidence_ids });
  }
  if (new Set(skus.map(({ id }) => id)).size !== skus.length) flags.push(flag('duplicate_sku', 'critical'));
  const blob = allText.join('\n');
  for (const [code, regex] of RISK_TERMS) {
    if (regex.test(blob)) flags.push(flag(code, 'critical'));
  }
  for (const term of rules.blocked_terms) {
    if (typeof term === 'string' && normalize(term) && normalize(blob).includes(normalize(term))) {
      flags.push(flag('configured_blocked_term', 'critical'));
      break;
    }
  }
  if (evidence.length > 180 || Buffer.byteLength(JSON.stringify([evidence, skus])) > 24000) {
    flags.push(flag('source_too_large', 'critical'));
  }
  return { evidence, skus, assets, flags };
}

function checkClaims(output, source, verifyClaims) {
  // Literal support alone cannot verify a translation. The host can supply a vetted
  // bilingual dictionary or another deterministic verifier for the exact source claims.
  if (!verifyClaims) return false;
  return verifyClaims({ output, evidence: source.evidence, skus: source.skus }) === true;
}

function quality({ source, output, images, verified }) {
  const score =
    (output.title.en && output.title.ar ? 15 : 0) +
    (output.features.length >= 2 ? 15 : output.features.length ? 7 : 0) +
    (output.keywords.length >= 3 ? 5 : 0) +
    (output.category_id ? 15 : 0) +
    (source.skus.every((sku) => sku.option_evidence_ids.length) ? 10 : 0) +
    (images.length ? 15 : 0) +
    (output.vision.cover_image_id ? 10 : 0) +
    (verified ? 15 : 0);
  return Math.max(0, score - source.flags.filter((entry) => entry.severity === 'critical').length * 20);
}

function createProductPipeline({ enrich, loadImage, getCategoryIds, verifyClaims }) {
  return async function productPipeline(job, rules, signal) {
    const source = readSource(job.raw_payload, rules);
    const { flags } = source;
    if (flags.some((entry) => entry.severity === 'critical')) {
      return { status: 'needs_review', flags, score: 0, images: [], payload: null, provider: null };
    }
    const images = [];
    for (const id of source.assets) {
      signal?.throwIfAborted();
      try {
        const original = await loadImage({ productId: job.product_id, imageId: id, signal, maxBytes: MAX_INPUT_BYTES });
        images.push({ id, data: await toWebP(original), mimeType: 'image/webp' });
      } catch {
        signal?.throwIfAborted();
        if (!flags.some((entry) => entry.code === 'image_unavailable')) flags.push(flag('image_unavailable'));
      }
    }
    if (!images.length) {
      flags.push(flag('no_usable_images', 'critical'));
      return { status: 'needs_review', flags, score: 0, images, payload: null, provider: null };
    }
    const categoryIds = await getCategoryIds(job);
    const processed = await enrich({ evidence: source.evidence, skus: source.skus, categoryIds,
      instructions: rules.prompt_instructions, images: images.slice(0, 4) });
    signal?.throwIfAborted();
    const { output, provider, model } = processed;
    const verified = checkClaims(output, source, verifyClaims);
    if (!verified) flags.push(flag('unverified_claims'));
    if (!output.category_id) flags.push(flag('category_unresolved'));
    if (!output.vision.cover_image_id) flags.push(flag('cover_requires_review'));
    const score = quality({ source, output, images, verified });
    const status = rules.auto_approve && score >= rules.approval_threshold && flags.length === 0
      ? 'approved' : 'needs_review';
    return { status, flags, score, images, provider, payload: {
      ...output, model,
      description: { en: output.features.map((item) => item.en), ar: output.features.map((item) => item.ar) },
      price_minor: job.raw_payload.price_minor,
      currency: job.raw_payload.currency,
      source_image_ids: images.map(({ id }) => id)
    } };
  };
}

module.exports = { createProductPipeline, toWebP };
