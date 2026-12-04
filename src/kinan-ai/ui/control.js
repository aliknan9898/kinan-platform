'use strict';

const root = document.querySelector('#workspace');
const statusLine = document.querySelector('#status');
const nav = document.querySelector('nav');
const statusLabels = {
  pending_ai: 'في الطابور', processing: 'قيد المعالجة', approved: 'معتمد',
  needs_review: 'يحتاج مراجعة', failed: 'فشل', published: 'منشور'
};
let active = 'overview';
let generation = 0;
const el = (name, value, className) => {
  const node = document.createElement(name);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
};
const pathForJob = (id) => `jobs/${encodeURIComponent(id)}`;
const json = (value) => JSON.stringify(value, null, 2);
const statusText = (key) => statusLabels[key] ?? key;

async function api(path, payload) {
  const options = payload === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
  };
  const response = await fetch(path, options);
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'SERVER_ERROR');
  return data;
}
function showError(error) {
  const translations = {
    FORBIDDEN: 'لا تملك صلاحية هذه العملية.', PUBLICATION_DISABLED: 'النشر معطل في إعدادات KINAN.',
    JOB_CHANGED: 'تغيرت حالة المنتج. أعد فتحه قبل التعديل.',
    RULES_CHANGED: 'تغيرت القواعد. أعد فتح الشاشة قبل الحفظ.',
    APPROVAL_REQUIRED: 'اعتمد المسودة قبل النشر.', CRITICAL_FLAGS: 'هناك تحذير حرج يحتاج حلًا.',
    INVALID_COPY: 'تحقق من العناوين والأوصاف المدخلة.', INVALID_RULES: 'تحقق من حقول القواعد وحد القبول.'
  };
  statusLine.textContent = translations[error.message] ?? `تعذّر إكمال العملية (${error.message}).`;
}
function button(label, action, disabled = false) {
  const node = el('button', label);
  node.type = 'button';
  node.disabled = disabled;
  node.addEventListener('click', async () => {
    node.disabled = true;
    statusLine.textContent = '';
    try { await action(); } catch (error) { showError(error); }
    finally { node.disabled = false; }
  });
  return node;
}
function grid() { return el('div', undefined, 'grid'); }
function meter(value, max) {
  const node = el('progress');
  node.max = Math.max(1, Number(max));
  node.value = Number(value);
  node.setAttribute('aria-label', `${value} / ${max}`);
  return node;
}
function table(headers, rows) {
  const box = el('div', undefined, 'table-wrap');
  const node = el('table');
  const row = node.createTHead().insertRow();
  for (const header of headers) row.append(el('th', header));
  const body = node.createTBody();
  for (const values of rows) {
    const rowNode = body.insertRow();
    for (const value of values) {
      const col = rowNode.insertCell();
      if (value instanceof Node) col.append(value);
      else col.textContent = value ?? '—';
    }
  }
  box.append(node);
  return box;
}
function field(name, value, type = 'text') {
  const wrap = el('label', name);
  const input = el(type === 'textarea' ? 'textarea' : 'input');
  if (type !== 'textarea') input.type = type;
  if (type === 'checkbox') input.checked = value;
  else input.value = value ?? '';
  wrap.append(input);
  return { wrap, input };
}

async function overview() {
  const data = await api('overview');
  const page = el('div');
  const cards = grid();
  for (const [key, name] of Object.entries(statusLabels)) {
    const card = el('article', name);
    card.append(el('strong', data.counts.find((row) => row.status === key)?.count ?? 0));
    cards.append(card);
  }
  const speed = el('article', 'متوسط زمن المعالجة خلال 24 ساعة');
  speed.append(el('strong', data.average_ms === null ? '—' : `${data.average_ms} ms`));
  cards.append(speed);
  page.append(cards, el('h2', 'حصة المزودين خلال 24 ساعة'));
  const quotas = grid();
  for (const value of data.quotas) {
    const card = el('article', `${value.provider} / ${value.scope_id}`);
    card.append(el('p', `${value.model} · ${value.enabled ? 'مفعّل' : 'متوقف'}`),
      el('p', `الطلبات ${value.used} / ${value.requests_per_day}`),
      meter(value.used, value.requests_per_day),
      el('p', `التوكنات المحجوزة ${value.tokens_used} / ${value.tokens_per_day}`),
      meter(value.tokens_used, value.tokens_per_day));
    quotas.append(card);
  }
  if (!data.quotas.length) quotas.append(el('p', 'لا توجد حصص مزودين مسجلة.'));
  page.append(quotas, el('h2', 'إحصاءات المفاتيح اليوم'),
    table(['المزود', 'النطاق', 'المفتاح', 'الطلبات', 'نجاح', '429', 'فشل', 'المتوسط ms'],
      data.metrics.map((row) => [row.provider,row.scope_id,row.key_id,row.requests,row.succeeded,row.rate_limited,row.failed,row.average_ms])));
  return page;
}

async function batches() {
  const data = await api('batches');
  const page = el('div');
  page.append(el('h2', 'الدفعات الأخيرة'));
  for (const row of data) {
    const card = el('article', row.id);
    const actions = el('div', undefined, 'actions');
    const run = (action) => async () => { await api(`batches/${row.id}/${action}`, {}); await render('batches'); };
    actions.append(button(row.paused ? 'استئناف' : 'إيقاف مؤقت', run(row.paused ? 'resume' : 'pause')),
      button('إعادة المهام الفاشلة', run('retry')));
    card.append(el('p', `${row.completed} / ${row.total}`), meter(row.completed, row.total), actions);
    page.append(card);
  }
  return page;
}

async function detail(id) {
  const job = await api(pathForJob(id));
  const page = el('div');
  const payload = job.review_payload ?? job.processed_payload;
  const title = el('h2', job.product_id);
  const panels = el('div', undefined, 'grid diff');
  const before = el('article');
  before.append(el('h3', 'بيانات المورد الأصلية'), el('pre', json(job.raw_payload)));
  const after = el('article');
  after.append(el('h3', 'المسودة المعالجة'), el('p', `${statusText(job.status)} · الجودة ${job.quality_score ?? '—'}`));
  if (job.flags.length) after.append(el('pre', json(job.flags)));
  const images = el('div', undefined, 'gallery');
  for (const { image_id } of job.images) {
    const image = el('img');
    image.alt = image_id;
    image.loading = 'lazy';
    image.src = `${pathForJob(id)}/images/${encodeURIComponent(image_id)}`;
    images.append(image);
  }
  after.append(images);
  const run = (action, edits = {}) => async () => {
    if (action === 'publish' && !window.confirm('هل تريد نشر هذا المنتج؟')) return;
    await api(`${pathForJob(id)}/${action}`, { revision: String(job.revision), ...edits });
    await render('review', id);
  };
  const locked = ['processing','published'].includes(job.status);
  if (payload) {
    const specs = [
      ['title_en','العنوان بالإنجليزية',payload.title.en,'text'],
      ['title_ar','العنوان بالعربية',payload.title.ar,'text'],
      ['description_en','الوصف بالإنجليزية',payload.description.en.join('\n'),'textarea'],
      ['description_ar','الوصف بالعربية',payload.description.ar.join('\n'),'textarea']
    ];
    const controls = specs.map(([key,label,value,type]) => ({ key, ...field(label, value, type) }));
    for (const control of controls) {
      control.input.disabled = locked;
      after.append(control.wrap);
    }
    const save = button('حفظ التعديل', () => run('edit',
      Object.fromEntries(controls.map(({ key,input }) => [key,input.value])))(), locked);
    after.append(save, el('pre', json({ keywords: payload.keywords, category_id: payload.category_id, skus: payload.skus, vision: payload.vision })));
  } else after.append(el('p', 'لا توجد مسودة صالحة للعرض.'));
  const actions = el('div', undefined, 'actions');
  actions.append(button('عودة إلى القائمة', () => render('review')),
    button('إعادة المعالجة', run('reprocess'), locked),
    button('اعتماد', run('approve'), locked || job.status !== 'needs_review' || !payload),
    button('نشر', run('publish'), job.status !== 'approved'));
  panels.append(before, after);
  page.append(title, actions, panels);
  return page;
}

async function review(id) {
  if (id) return detail(id);
  const page = el('div');
  const select = el('select');
  select.setAttribute('aria-label', 'حالة المنتج');
  for (const [value, label] of [['','كل الحالات'], ...Object.entries(statusLabels)]) {
    const option = el('option', label);
    option.value = value;
    select.append(option);
  }
  const list = el('div');
  let loadId = 0;
  async function load() {
    const current = ++loadId;
    const rows = await api(`jobs?status=${encodeURIComponent(select.value)}`);
    if (current !== loadId) return;
    list.replaceChildren(table(['المنتج','الحالة','الجودة','الإجراء'], rows.map((row) =>
      [row.product_id,statusText(row.status),row.quality_score,button('فتح', () => render('review',row.id))])));
  }
  select.addEventListener('change', () => load().catch(showError));
  page.append(el('h2','مراجعة المنتجات'),select,list);
  await load();
  return page;
}

async function audit() {
  const page = el('div');
  const filter = field('نوع الحدث أو رمز التحذير', '');
  const list = el('div');
  let loadId = 0;
  async function load() {
    const current = ++loadId;
    const rows = await api(`audit?kind=${encodeURIComponent(filter.input.value.trim())}`);
    if (current !== loadId) return;
    list.replaceChildren(table(['الوقت','النوع','المستخدم','المهمة','التفاصيل'],
      rows.map((row) => [new Date(row.created_at).toLocaleString('ar'),row.kind,row.actor,row.job_id,el('pre',json(row.details))])));
  }
  page.append(el('h2','سجل العمليات'),filter.wrap,button('تصفية', load),list);
  await load();
  return page;
}

async function rules() {
  const [data, keys] = await Promise.all([api('rules'),api('keys')]);
  const page = el('div');
  const terms = field('الكلمات المحظورة، كلمة أو عبارة في كل سطر', data.blocked_terms.join('\n'), 'textarea');
  const prompt = field('تعليمات تحرير إضافية',data.prompt_instructions,'textarea');
  const threshold = field('حد الاعتماد التلقائي',data.approval_threshold,'number');
  threshold.input.min = 85;
  threshold.input.max = 100;
  const auto = field('تفعيل الاعتماد التلقائي',data.auto_approve,'checkbox');
  const config = el('article');
  config.append(el('h2','قواعد المعالجة'),terms.wrap,prompt.wrap,threshold.wrap,auto.wrap,
    button('حفظ القواعد',async () => {
      await api('rules',{ version:String(data.version),blocked_terms:terms.input.value.split('\n').map((value) => value.trim()).filter(Boolean),
        prompt_instructions:prompt.input.value,approval_threshold:Number(threshold.input.value),auto_approve:auto.input.checked });
      await render('rules');
      statusLine.textContent = 'حُفظت القواعد.';
    }));
  const rotation = el('article');
  rotation.append(el('h2','مفاتيح المزودين'));
  for (const key of keys) {
    const secret = field(`${key.provider} / ${key.scope_id} / ${key.key_id}`,'','password');
    secret.input.autocomplete = 'new-password';
    rotation.append(secret.wrap,button('تدوير المفتاح',async () => {
      const value = secret.input.value;
      secret.input.value = '';
      await api('keys/rotate',{ provider:key.provider,scope_id:key.scope_id,key_id:key.key_id,value });
      statusLine.textContent = 'دُوّر المفتاح.';
    }));
  }
  if (!keys.length) rotation.append(el('p','لا توجد مفاتيح مُسجّلة.'));
  page.append(config,rotation);
  return page;
}

const views = { overview,batches,review,audit,rules };
async function render(view, arg, refresh = false) {
  const current = ++generation;
  active = view;
  if (!refresh) {
    root.replaceChildren();
    statusLine.textContent = 'جارٍ التحميل…';
  }
  for (const item of nav.querySelectorAll('button')) {
    if (item.dataset.view === view) item.setAttribute('aria-current','page');
    else item.removeAttribute('aria-current');
  }
  try {
    const result = await views[view](arg);
    if (current === generation) {
      root.replaceChildren(result);
      if (!refresh) statusLine.textContent = '';
    }
  } catch (error) {
    if (current === generation) showError(error);
  }
}

nav.addEventListener('click',(event) => {
  const { view } = event.target.dataset;
  if (Object.hasOwn(views,view)) void render(view);
});
void render('overview');
setInterval(() => { if (active === 'overview' && !document.hidden) void render('overview',undefined,true); },10000);
