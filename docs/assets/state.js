// Field definitions, defaults, validation and share-link encoding. No DOM access.

const LINK_VERSION = '2';
const NAME_LENGTH = 20; // same as maxlength in the pages

// Maximums are a judgement: high enough for real households, low enough to stop typing errors.
const MAX_INCOME = 40000;
const MAX_PENSION_GAP = 3000;

const money = (max, initial) => ({ type: 'money', min: 0, max, initial });
const rate = (initial) => ({ type: 'percent', min: 0, max: 100, step: 5, initial });

export const FIELDS = {
  status: { type: 'choice', options: ['cohabiting', 'married'], initial: 'cohabiting' },
  children: { type: 'count', min: 0, max: 6, step: 1, initial: 1 },
  household: money(25000, 5000),
  perChild: money(6000, 2000),
  sharePension: { type: 'choice', options: ['no', 'yes'], initial: 'no' },
  'a.income': money(MAX_INCOME, 7000),
  'a.workRate': rate(100),
  'a.fullTimeIncome': money(MAX_INCOME, 7000),
  'a.homeShare': rate(100),
  'a.pensionGap': money(MAX_PENSION_GAP, 0),
  'b.income': money(MAX_INCOME, 3600),
  'b.workRate': rate(60),
  'b.fullTimeIncome': money(MAX_INCOME, 6000),
  'b.homeShare': rate(100),
  'b.pensionGap': money(MAX_PENSION_GAP, 400),
};

/** The fictional example shown on first load. */
export const DEFAULTS = Object.freeze(
  Object.fromEntries(Object.entries(FIELDS).map(([key, field]) => [key, field.initial])),
);

const PLAIN_NUMBER = /^\d+$/;
const GROUPED_NUMBER = /^\d{1,3}(?:[ '’\u00a0\u202f]\d{3})+$/;
const DECIMALS = /[.,]\d{1,2}$/;

/** The rule that a number breaks, or null. */
function limitError(field, value) {
  if (value < field.min || value > field.max) return 'range';
  return field.step && value % field.step !== 0 ? 'step' : null;
}

/** Validates typed text. Returns { value } or { error: 'required' | 'number' | 'whole' | 'range' | 'step' }. */
export function parseField(key, text) {
  const field = FIELDS[key];
  const trimmed = String(text).trim();
  if (trimmed === '') return { error: 'required' };
  if (field.type === 'choice') {
    return field.options.includes(trimmed) ? { value: trimmed } : { error: 'number' };
  }
  const digits = trimmed.replace(/^[-−]/, '');
  const integer = digits.replace(DECIMALS, '');
  if (!PLAIN_NUMBER.test(integer) && !GROUPED_NUMBER.test(integer)) return { error: 'number' };
  if (integer !== digits) return { error: field.type === 'money' ? 'whole' : 'step' };
  const size = Number(integer.replace(/[ '’\u00a0\u202f]/g, ''));
  const value = digits === trimmed || size === 0 ? size : -size;
  const error = limitError(field, value);
  return error ? { error } : { value };
}

/** Full-time income implied by the working rate, to the nearest 10 below 100 % but never below the income. Null at a rate of 0 %. */
export function estimateFullTime(income, workRate) {
  if (!(workRate > 0)) return null;
  if (workRate === 100) return income;
  const estimate = Math.round(income / (workRate / 100) / 10) * 10;
  return Math.min(Math.max(estimate, income), FIELDS['a.fullTimeIncome'].max);
}

/** Part-time work cannot pay more than full-time work. At 100 % the full-time income is not used. */
export function isFullTimeTooLow(values, partner) {
  return values[`${partner}.workRate`] < 100 && values[`${partner}.fullTimeIncome`] < values[`${partner}.income`];
}

/** Whether the stored full-time income must be the user's own figure. */
export function estimateIsEdited(values, partner) {
  const derived = estimateFullTime(values[`${partner}.income`], values[`${partner}.workRate`]);
  return values[`${partner}.fullTimeIncome`] !== derived;
}

/**
 * Converts the flat field values to the input of simulate().
 * Married couples never share the pension gap: a divorce splits the 2nd pillar in principle.
 */
export function toSimulation(values) {
  const partner = (p) => ({
    income: values[`${p}.income`],
    workRate: values[`${p}.workRate`],
    fullTimeIncome: values[`${p}.fullTimeIncome`],
    homeShare: values[`${p}.homeShare`],
    pensionGap: values[`${p}.pensionGap`],
  });
  const { household, children, perChild } = values;
  const sharePension = values.sharePension === 'yes' && values.status === 'cohabiting';
  return { a: partner('a'), b: partner('b'), household, children, perChild, sharePension };
}

export const cleanName = (text) => text.trim().slice(0, NAME_LENGTH);

/** Fragment content without the leading '#'. Only known fields and filled-in names are written. */
export function encodeShare(values, names = {}) {
  const params = new URLSearchParams({ v: LINK_VERSION });
  for (const key of Object.keys(FIELDS)) params.set(key, String(values[key]));
  for (const partner of ['a', 'b']) {
    const name = cleanName(names[partner] ?? '');
    if (name) params.set(`${partner}.name`, name);
  }
  return params.toString();
}

function decodeValue(field, text) {
  if (field.type === 'choice') return field.options.includes(text) ? text : null;
  if (!/^-?\d{1,12}(?:\.\d{1,2})?$/.test(text)) return null;
  // Links created when amounts could have centimes still load. `|| 0` avoids -0.
  const value = field.type === 'money' ? Math.round(Number(text)) || 0 : Number(text);
  return limitError(field, value) ? null : value;
}

/**
 * Reads a URL fragment. A link is accepted only when it is complete and within the limits:
 * example or corrected figures among the shared ones would mislead the reader. Names are optional and default to ''.
 * Returns { kind: 'none' } | { kind: 'invalid' } | { kind: 'ok', values, names }.
 */
export function decodeShare(fragment) {
  const text = fragment.replace(/^#/, '');
  if (text === '' || /^[A-Za-z][\w-]*$/.test(text)) return { kind: 'none' };
  const invalid = { kind: 'invalid' };
  if (text.length > 2000) return invalid;
  const params = new URLSearchParams(text);
  if (params.get('v') !== LINK_VERSION) return invalid;
  const values = {};
  for (const [key, field] of Object.entries(FIELDS)) {
    const found = params.getAll(key);
    const value = found.length === 1 ? decodeValue(field, found[0]) : null;
    if (value === null) return invalid;
    values[key] = value;
  }
  if (isFullTimeTooLow(values, 'a') || isFullTimeTooLow(values, 'b')) return invalid;
  const names = {};
  for (const partner of ['a', 'b']) {
    const found = params.getAll(`${partner}.name`);
    if (found.length > 1) return invalid;
    names[partner] = cleanName(found[0] ?? '');
  }
  return { kind: 'ok', values, names };
}
