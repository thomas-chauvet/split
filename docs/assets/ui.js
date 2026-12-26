// DOM rendering and events. Values from the URL or the user only reach the page
// through textContent and form values, never as HTML.

import { METHODS, affordability, simulate } from './calc.js';
import { explain } from './explain.js';
import {
  DEFAULTS, FIELDS, cleanName, decodeShare, encodeShare, estimateFullTime, estimateIsEdited,
  isFullTimeTooLow, parseField, toSimulation,
} from './state.js';
import { translate } from './strings.js';

const lang = document.documentElement.lang === 'fr' ? 'fr' : 'en';
const locale = `${lang}-CH`;
const t = (key, values) => translate(lang, key, values);
const byId = (id) => document.getElementById(id);

const PARTNERS = ['a', 'b'];
const PART_TIME_FIELDS = ['fullTimeIncome', 'homeShare', 'pensionGap'];
const MESSAGE_DELAY = 500;
const COPIED_DELAY = 2000;

const form = byId('inputs');

let values = { ...DEFAULTS }; // last valid value of each field
let shown = { ...DEFAULTS }; // complete valid set behind the visible results
let errors = {}; // field key -> error code
const edited = { a: false, b: false }; // full-time estimates typed by the user

// ---------- Formatting ----------

const integer = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });

/** Rounds for display and avoids "-0". */
const whole = (value) => Math.round(value) || 0;

function formatNumber(value) {
  const rounded = whole(value);
  return (rounded < 0 ? '−' : '') + integer.format(Math.abs(rounded));
}
const formatMoney = (value) => `CHF\u00a0${formatNumber(value)}`;

const typedName = (partner) => cleanName(form.elements[`${partner}.name`].value);
const displayName = (partner) => typedName(partner) || partner.toUpperCase();

function element(tag, className, content = []) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (Array.isArray(content)) node.append(...content);
  else node.textContent = content;
  return node;
}

function setMessage(id, text) {
  const node = byId(id);
  node.textContent = text || '';
  node.hidden = !text;
}

// One live region, delayed so that typing does not trigger a stream of announcements.
let liveTimer;
function announce(text) {
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => { byId('live').textContent = text; }, MESSAGE_DELAY);
}

// ---------- Form state ----------

const partnerOf = (key) => key.split('.')[0];

/** Hidden fields have no effect, so their errors must not block the results. */
function isVisible(key) {
  const [partner, name] = key.split('.');
  if (PART_TIME_FIELDS.includes(name) && values[`${partner}.workRate`] === 100) return false;
  if (name === 'pensionGap') return values.status === 'cohabiting';
  return key !== 'perChild' || values.children > 0;
}

/** Keys of the visible fields to correct, in the order of the form. */
const visibleErrors = () => Object.keys(FIELDS).filter((key) => errors[key] && isVisible(key));
const hasErrors = () => visibleErrors().length > 0;

function writeField(key, value) {
  const control = form.elements[key];
  if (control.type === 'checkbox') {
    control.checked = value === 'yes';
    return;
  }
  control.value = String(value);
  const slider = form.querySelector(`[data-slider="${key}"]`);
  if (slider) slider.value = String(value);
}

function writeForm() {
  for (const key of Object.keys(FIELDS)) writeField(key, values[key]);
}

/** Keeps an untouched full-time estimate in line with income and working rate. */
function syncEstimate(partner) {
  if (edited[partner]) return;
  const key = `${partner}.fullTimeIncome`;
  const estimate = estimateFullTime(values[`${partner}.income`], values[`${partner}.workRate`]);
  if (estimate === null) {
    form.elements[key].value = '';
    errors[key] = 'required';
  } else {
    values[key] = estimate;
    delete errors[key];
    writeField(key, estimate);
  }
}

/** Compares full-time income with income, once every figure involved is valid by itself. */
function checkFullTime(partner) {
  const key = `${partner}.fullTimeIncome`;
  if (errors[key] && errors[key] !== 'belowIncome') return;
  const comparable = !errors[`${partner}.income`] && !errors[`${partner}.workRate`];
  if (comparable && isFullTimeTooLow(values, partner)) errors[key] = 'belowIncome';
  else delete errors[key];
}

function readField(key, text) {
  const { value, error } = parseField(key, text);
  if (error) {
    errors[key] = error;
    if (/\.(income|workRate)$/.test(key)) checkFullTime(partnerOf(key));
    return;
  }
  delete errors[key];
  values[key] = value;
  const slider = form.querySelector(`[data-slider="${key}"]`);
  if (slider) slider.value = String(value);
  if (/\.(income|workRate)$/.test(key)) syncEstimate(partnerOf(key));
  if (/\.(income|workRate|fullTimeIncome)$/.test(key)) checkFullTime(partnerOf(key));
}

function loadValues(next) {
  values = { ...next };
  errors = {};
  for (const partner of PARTNERS) edited[partner] = estimateIsEdited(values, partner);
  writeForm();
  update();
}

// ---------- Errors ----------

function errorText(key) {
  const code = errors[key];
  const field = FIELDS[key];
  if (code === 'required' && key.endsWith('.fullTimeIncome') && values[`${partnerOf(key)}.workRate`] === 0) {
    return t('error.estimate');
  }
  if (code === 'range') return t('error.range', { min: formatNumber(field.min), max: formatNumber(field.max) });
  if (code === 'belowIncome') return t('error.belowIncome', { income: formatMoney(values[`${partnerOf(key)}.income`]) });
  return t(`error.${code}`, { step: field.step });
}

let errorTimer;
function showErrors() {
  clearTimeout(errorTimer);
  for (const key of Object.keys(FIELDS)) {
    const message = byId(`${key.replace('.', '-')}-error`);
    if (!message) continue;
    const active = Boolean(errors[key]) && isVisible(key);
    message.textContent = active ? errorText(key) : '';
    message.hidden = !active;
    form.elements[key].setAttribute('aria-invalid', String(active));
  }
  const outdated = hasErrors();
  setMessage('outdated', outdated ? t('notice.outdated') : '');
  byId('results').classList.toggle('is-outdated', outdated);
  if (outdated) setMessage('live-result', t('notice.outdated'));
  if (outdated) announce(t('notice.outdated'));
}

// ---------- Results ----------

function renderBar(value, scale) {
  const fill = element('span', 'bar-fill');
  const span = scale.high - scale.low || 1;
  fill.style.left = `${((Math.min(value, 0) - scale.low) / span) * 100}%`;
  fill.style.width = `${(Math.abs(value) / span) * 100}%`;
  const zero = element('span', 'bar-zero');
  zero.style.left = `${(-scale.low / span) * 100}%`;
  const bar = element('div', value < 0 ? 'bar is-negative' : 'bar', [fill, zero]);
  bar.setAttribute('aria-hidden', 'true');
  return bar;
}

/** One labelled amount. What is paid and what is left share this layout, so both stand out equally. */
const renderFigure = (label, amount, extra) => element('div', 'figure', [
  element('p', 'figure-label', t(label)),
  element('p', 'figure-amount', formatMoney(amount)),
  ...(extra ? [extra] : []),
]);

function renderPayment(pays, income) {
  if (whole(pays) < 0) return renderFigure('result.receives', -pays);
  const share = income > 0 && t('result.share', { percent: formatNumber((pays / income) * 100) });
  return renderFigure('result.pays', pays, share && element('p', 'person-detail', share));
}

/** What happens to the part of the pension gap that is due to the home. Null when there is nothing to say. */
function pensionText(saved, gap) {
  if (saved > 0) return t('result.savings', { amount: formatMoney(saved) });
  return gap > 0 && shown.status === 'cohabiting' ? t('result.gap', { amount: formatMoney(gap) }) : null;
}

function renderPerson(partner, method, scale, gap) {
  const left = method.left[partner];
  const lines = [
    element('p', 'person-name', [element('span', 'swatch'), displayName(partner)]),
    renderPayment(method.pays[partner], shown[`${partner}.income`]),
    renderFigure('result.left', left, renderBar(left, scale)),
  ];
  if (whole(left) < 0) lines.push(element('p', 'person-warning', t('result.negative')));
  const pension = pensionText(method.savings[partner], gap);
  if (pension) lines.push(element('p', 'person-detail', pension));
  return element('div', `person person-${partner}`, lines);
}

const methodTitle = (key) => `${METHODS.indexOf(key) + 1}. ${t(`method.${key}`)}`;

const CALCULATION_FORMAT = { number: formatNumber, percent: (value) => `${value}\u00a0%` };

/** The calculation of one method with the figures in use. */
function renderCalculation(key, result, open) {
  const { savings } = result[key];
  const lines = explain(key, shown, result, CALCULATION_FORMAT).map(({ label, partner, expression, value, note }) => {
    const amount = element('strong', '', formatMoney(value));
    const sum = element('p', 'calc-sum', expression ? [`${expression} = `, amount] : [amount]);
    if (note) sum.append(' ', element('span', 'small', `(${t(`calc.note.${note}`)})`));
    return element('li', '', [
      element('p', 'calc-label', t(`calc.${label}`, { name: partner && displayName(partner) })), sum,
    ]);
  });
  const panel = element('details', 'calc', [
    element('summary', '', t('calc.open', { number: METHODS.indexOf(key) + 1 })),
    element('p', '', t(`calc.formula.${key}`)),
    ...(savings.a + savings.b > 0 ? [element('p', '', t('calc.formula.pension'))] : []),
    element('ol', '', lines),
    element('p', 'small', t('calc.rounding')),
  ]);
  panel.dataset.method = key;
  panel.open = open;
  return panel;
}

function renderMethod(key, result, scale, open) {
  return element('li', 'row', [
    element('div', 'method-head', [
      element('h4', '', methodTitle(key)),
      element('p', 'small', t(`rule.${key}`)),
    ]),
    element('div', 'people', PARTNERS.map((p) => renderPerson(p, result[key], scale, result.pension[p]))),
    renderCalculation(key, result, open),
  ]);
}

/** Lowest and highest amount left for each person, so that no method stands out. */
function rangeText(result) {
  const people = PARTNERS.map((p) => {
    const lefts = METHODS.map((key) => result[key].left[p]);
    return t('result.span', {
      name: displayName(p), low: formatMoney(Math.min(...lefts)), high: formatNumber(Math.max(...lefts)),
    });
  });
  return t('result.range', { people: people.join('. ') });
}

function renderResults() {
  const result = simulate(toSimulation(shown));
  byId('results-body').hidden = !result;
  if (!result) {
    setMessage('notice', t('notice.noIncome'));
    setMessage('live-result', t('notice.noIncome'));
    announce(t('notice.noIncome'));
    return;
  }

  const hasGap = result.pension.a + result.pension.b > 0;
  byId('pension-empty').hidden = hasGap;
  // A hidden element still counts in a description, so the note is linked only while it shows.
  form.elements.sharePension.setAttribute('aria-describedby', hasGap ? 'pension-help' : 'pension-help pension-empty');
  const status = affordability(result);
  const notice = status === 'ok' ? '' : t(`notice.${status}`);
  setMessage('notice', notice);
  const range = rangeText(result);
  setMessage('live-result', notice || range);
  byId('totals').textContent = t('result.totals', {
    costs: formatMoney(result.costs), balance: formatMoney(result.balance),
  });

  // One scale for every bar, so lengths compare across methods.
  const lefts = METHODS.flatMap((key) => [result[key].left.a, result[key].left.b]);
  const scale = { low: Math.min(0, ...lefts), high: Math.max(0, ...lefts) };
  // Calculations stay open while the figures change.
  const open = [...document.querySelectorAll('.calc[open]')].map((panel) => panel.dataset.method);
  byId('comparison').replaceChildren(
    ...METHODS.map((key) => renderMethod(key, result, scale, open.includes(key))),
  );
  announce([notice, range].filter(Boolean).join(' '));
}

function renderStatusTable() {
  setMessage('status-note', t('status.note', { status: t(`status.${shown.status}`) }));
  for (const cell of document.querySelectorAll('#status-table [data-status]')) {
    cell.classList.toggle('is-selected', cell.dataset.status === shown.status);
  }
}

function renderPrintInputs() {
  const notUsed = t('print.notUsed');
  const table = (className, rows) => {
    const body = element('tbody', '', rows.map(([head, ...cells]) => {
      const th = element('th', '', head);
      th.scope = 'row';
      return element('tr', '', [th, ...cells.map((text) => element('td', '', text))]);
    }));
    return element('table', className, [body]);
  };
  const married = shown.status === 'married';
  const isUnused = (name, p) => (PART_TIME_FIELDS.includes(name) && shown[`${p}.workRate`] === 100)
    || (name === 'pensionGap' && married);
  const partnerRow = (name, format) => [t(`print.${name}`), ...PARTNERS.map((p) => (
    isUnused(name, p) ? notUsed : format(shown[`${p}.${name}`])
  ))];
  const percent = (value) => `${value}\u00a0%`;
  byId('print-inputs').replaceChildren(
    element('h4', '', t('print.inputs')),
    element('p', 'small', t('print.perMonth')),
    table('', [
      [t('print.status'), t(`status.${shown.status}`)],
      [t('print.children'), String(shown.children)],
      [t('print.household'), formatMoney(shown.household)],
      [t('print.perChild'), shown.children > 0 ? formatMoney(shown.perChild) : notUsed],
      [t('print.sharePension'), married ? notUsed : t(`print.${shown.sharePension}`)],
    ]),
    table('partners', [
      ['', ...PARTNERS.map(displayName)],
      partnerRow('income', formatMoney),
      partnerRow('workRate', percent),
      partnerRow('fullTimeIncome', formatMoney),
      partnerRow('homeShare', percent),
      partnerRow('pensionGap', formatMoney),
    ]),
  );
}

function renderPrintDate() {
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(new Date());
  byId('print-date').textContent = t('print.date', { date });
}

/** Shows or hides fields, then renders results when every visible field is valid. */
function update() {
  for (const node of form.querySelectorAll('[data-field]')) node.hidden = !isVisible(node.dataset.field);
  byId('pension-choice').hidden = values.status === 'married';
  byId('pension-married').hidden = values.status !== 'married';
  for (const button of form.querySelectorAll('[data-recalculate]')) {
    const partner = button.dataset.recalculate;
    button.hidden = !edited[partner] || values[`${partner}.workRate`] === 0;
  }
  byId('share-panel').hidden = true; // an earlier link no longer matches the figures
  if (hasErrors()) {
    clearTimeout(errorTimer);
    errorTimer = setTimeout(showErrors, MESSAGE_DELAY); // do not flag half-typed numbers
    return;
  }
  shown = { ...values };
  showErrors();
  renderResults();
  renderStatusTable();
  renderPrintInputs();
}

// ---------- Share ----------

const shareFragment = () => `#${encodeShare(shown, { a: typedName('a'), b: typedName('b') })}`;

function showShareStatus(text) {
  byId('share-status').textContent = text;
  announce(text);
}

/** Returns whether the browser allowed the copy. If not, selects the link so that the user can copy it. */
async function copyShareLink() {
  const field = byId('share-link');
  try {
    await navigator.clipboard.writeText(field.value);
    showShareStatus(t('share.copied'));
    return true;
  } catch {
    field.focus();
    field.select();
    showShareStatus(t('share.manual'));
    return false;
  }
}

async function createShareLink() {
  const panel = byId('share-panel');
  const ready = !hasErrors();
  panel.hidden = false;
  for (const node of panel.querySelectorAll('label, input, #share-copy')) node.hidden = !ready;
  byId('share-native').hidden = !ready || !navigator.share;
  if (!ready) {
    showErrors();
    showShareStatus(t('share.blocked'));
    form.elements[visibleErrors()[0]].focus();
    return;
  }
  byId('share-link').value = `${location.origin}${location.pathname}${shareFragment()}`;
  await copyShareLink();
}

/** Loads a share link from the address bar, then removes the figures from it. */
function readAddress() {
  const link = decodeShare(location.hash);
  if (link.kind === 'none') return false;
  history.replaceState(null, '', location.pathname + location.search);
  if (link.kind === 'ok') {
    for (const partner of PARTNERS) form.elements[`${partner}.name`].value = link.names[partner];
    renderNames();
  }
  loadValues(link.kind === 'ok' ? link.values : DEFAULTS);
  const message = t(link.kind === 'ok' ? 'link.loaded' : 'link.invalid');
  setMessage('link-message', message);
  announce(message);
  return true;
}

// ---------- Events ----------

function renderNames() {
  for (const node of document.querySelectorAll('[data-name]')) node.textContent = displayName(node.dataset.name);
}

form.addEventListener('input', ({ target }) => {
  if (target.name.endsWith('.name')) {
    renderNames();
    if (!hasErrors()) update();
    return;
  }
  const key = target.dataset.slider || target.name;
  if (target.dataset.slider) form.elements[key].value = target.value;
  if (key.endsWith('.fullTimeIncome')) edited[partnerOf(key)] = true;
  readField(key, target.value);
  update();
});

// The checkbox sits with the results, outside the form element, so its events do not reach the form.
form.elements.sharePension.addEventListener('input', ({ target }) => {
  readField(target.name, target.checked ? 'yes' : 'no');
  update();
});

// Leaving a field shows its error at once.
form.addEventListener('change', showErrors);
form.addEventListener('submit', (event) => event.preventDefault());

form.addEventListener('click', ({ target }) => {
  const partner = target.dataset.recalculate;
  if (!partner) return;
  edited[partner] = false;
  syncEstimate(partner);
  update();
  form.elements[`${partner}.fullTimeIncome`].focus(); // the button is now hidden
});

byId('print').addEventListener('click', () => window.print());
window.addEventListener('beforeprint', renderPrintDate);
byId('share').addEventListener('click', createShareLink);

// The status may already say "copied", so the button itself confirms each press.
const copyButton = byId('share-copy');
const copyLabel = copyButton.textContent;
let copyTimer;
copyButton.addEventListener('click', async () => {
  if (!await copyShareLink()) return;
  copyButton.textContent = t('share.copiedShort');
  clearTimeout(copyTimer);
  copyTimer = setTimeout(() => { copyButton.textContent = copyLabel; }, COPIED_DELAY);
});
byId('share-link').addEventListener('focus', ({ target }) => target.select());
byId('share-native').addEventListener('click', () => {
  // Rejection means that the user closed the share sheet.
  navigator.share({ title: document.title, url: byId('share-link').value }).catch(() => {});
});

// The other page reads the figures and names from its fragment, then clears it.
const languageSwitch = byId('language-switch');
const languageTarget = languageSwitch.getAttribute('href');
const passFigures = () => {
  languageSwitch.href = languageTarget + shareFragment();
  setTimeout(() => { languageSwitch.href = languageTarget; }, 0);
};
languageSwitch.addEventListener('click', passFigures);
languageSwitch.addEventListener('auxclick', passFigures); // middle click

/** Opens the folded part that a link points to, or that contains its target. */
function openFold(hash) {
  const fold = document.getElementById(hash.slice(1))?.closest('.fold');
  if (fold) fold.open = true;
}
document.addEventListener('click', ({ target }) => {
  const link = target.closest('a[href^="#"]');
  if (link) openFold(link.hash);
});

window.addEventListener('hashchange', readAddress);

byId('script-note').hidden = true;
byId('simulator-app').hidden = false;
openFold(location.hash);
renderPrintDate();
renderNames();
if (!readAddress()) loadValues(DEFAULTS);
