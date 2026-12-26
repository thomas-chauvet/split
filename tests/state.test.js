import { test } from 'node:test';
import assert from 'node:assert/strict';
import { METHODS, simulate } from '../docs/assets/calc.js';
import {
  DEFAULTS, FIELDS, decodeShare, encodeShare, estimateFullTime, estimateIsEdited, isFullTimeTooLow,
  parseField, toSimulation,
} from '../docs/assets/state.js';

test('defaults give the T1 results in whole francs', () => {
  const result = simulate(toSimulation(DEFAULTS));
  const left = METHODS.map((key) => [Math.round(result[key].left.a), Math.round(result[key].left.b)]);
  assert.deepEqual(left, [[3500, 100], [2377, 1223], [1800, 1800], [1938, 1662]]);
});

test('amounts accept Swiss thousands separators', () => {
  for (const text of ['7000', '7 000', "7'000", '7’000', '7\u00a0000', '7\u202f000', ' 7000 ']) {
    assert.deepEqual(parseField('a.income', text), { value: 7000 }, text);
  }
});

test('amounts are whole francs', () => {
  for (const text of ['7000.50', '7000,5', '7’000.50', '7000.00', '-7000.50']) {
    assert.deepEqual(parseField('a.income', text), { error: 'whole' }, text);
  }
  assert.deepEqual(parseField('a.workRate', '62.5'), { error: 'step' }, 'centimes would make no sense for a rate');
});

test('each amount has a realistic maximum', () => {
  const limits = {
    household: 25000, perChild: 6000,
    'a.income': 40000, 'a.fullTimeIncome': 40000, 'a.pensionGap': 3000,
    'b.income': 40000, 'b.fullTimeIncome': 40000, 'b.pensionGap': 3000,
  };
  for (const [key, max] of Object.entries(limits)) {
    assert.deepEqual(parseField(key, '0'), { value: 0 }, key);
    assert.deepEqual(parseField(key, String(max)), { value: max }, key);
    assert.deepEqual(parseField(key, String(max + 1)), { error: 'range' }, key);
  }
});

test('part-time work needs a full-time income at least equal to the income', () => {
  const tooLow = (fullTimeIncome, workRate = 60) => isFullTimeTooLow(
    { ...DEFAULTS, 'b.workRate': workRate, 'b.fullTimeIncome': fullTimeIncome }, 'b',
  );
  assert.equal(tooLow(3599), true);
  assert.equal(tooLow(3600), false);
  assert.equal(tooLow(3599, 100), false, 'the field is hidden at a full working rate');
});

test('invalid text is reported, never guessed', () => {
  for (const text of ['abc', '7,000', '7.000', '70 00', '7e3', '1 2', '0x10', '--5', '7000 CHF', 'Infinity', 'NaN']) {
    assert.deepEqual(parseField('a.income', text), { error: 'number' }, text);
  }
  assert.deepEqual(parseField('a.income', '  '), { error: 'required' });
  assert.deepEqual(parseField('a.income', '-1'), { error: 'range' });
  assert.deepEqual(parseField('a.workRate', '63'), { error: 'step' });
  assert.deepEqual(parseField('a.workRate', '105'), { error: 'range' });
  assert.deepEqual(parseField('children', '1.5'), { error: 'step' });
  assert.deepEqual(parseField('status', 'married'), { value: 'married' });
  assert.deepEqual(parseField('status', 'other'), { error: 'number' });
});

test('full-time estimate', () => {
  assert.equal(estimateFullTime(3600, 60), 6000);
  assert.equal(estimateFullTime(5000, 70), 7140);
  assert.equal(estimateFullTime(7005, 100), 7005, 'no rounding at a full working rate');
  assert.equal(estimateFullTime(0, 0), null);
  assert.equal(estimateFullTime(30000, 50), 40000, 'limited to the field maximum');
  assert.equal(estimateFullTime(41, 95), 41, 'rounding never goes below the income');
});

test('an estimate that differs from the derived value counts as edited', () => {
  assert.equal(estimateIsEdited(DEFAULTS, 'b'), false);
  assert.equal(estimateIsEdited({ ...DEFAULTS, 'b.fullTimeIncome': 5500 }, 'b'), true);
  assert.equal(estimateIsEdited({ ...DEFAULTS, 'b.workRate': 0 }, 'b'), true);
  assert.equal(estimateIsEdited(DEFAULTS, 'a'), false);
  assert.equal(estimateIsEdited({ ...DEFAULTS, 'a.fullTimeIncome': 6500 }, 'a'), true, 'also at a full working rate');
});

test('the pension gap is shared only by cohabiting couples who ask for it', () => {
  const shared = (changes) => toSimulation({ ...DEFAULTS, ...changes }).sharePension;
  assert.equal(shared({}), false);
  assert.equal(shared({ sharePension: 'yes' }), true);
  assert.equal(shared({ sharePension: 'yes', status: 'married' }), false);
});

test('share link round trip restores every value', () => {
  const values = {
    status: 'married', children: 3, household: 4321, perChild: 0, sharePension: 'yes',
    'a.income': 0, 'a.workRate': 0, 'a.fullTimeIncome': 40000, 'a.homeShare': 35, 'a.pensionGap': 3000,
    'b.income': 4100, 'b.workRate': 85, 'b.fullTimeIncome': 4700, 'b.homeShare': 0, 'b.pensionGap': 12,
  };
  assert.deepEqual(Object.keys(values).sort(), Object.keys(FIELDS).sort());
  assert.deepEqual(decodeShare(`#${encodeShare(values)}`), { kind: 'ok', values, names: { a: '', b: '' } });
  assert.ok(encodeShare(values).startsWith('v=2&'));
});

test('share link carries first names when they are filled in', () => {
  const names = { a: 'Zoé & Lou=#1', b: '<b>李</b>' };
  assert.deepEqual(decodeShare(`#${encodeShare(DEFAULTS, names)}`), { kind: 'ok', values: DEFAULTS, names });
  assert.deepEqual(decodeShare(`#${encodeShare(DEFAULTS, { a: ' Camille ', b: '  ' })}`).names, { a: 'Camille', b: '' });
  assert.doesNotMatch(encodeShare(DEFAULTS, { a: '', b: ' ' }), /name/, 'empty names are left out');
});

test('names from a link are limited to the length of their field', () => {
  assert.equal(decodeShare(link({ 'a.name': 'x'.repeat(50) })).names.a, 'x'.repeat(20));
});

const link = (changes) => {
  const params = new URLSearchParams(encodeShare(DEFAULTS));
  for (const [key, value] of Object.entries(changes)) {
    if (value === null) params.delete(key); else params.set(key, value);
  }
  return `#${params}`;
};

test('links that break a limit are refused, not corrected', () => {
  const broken = [
    { 'a.income': '40001' }, { 'b.income': '-50' }, { household: '25001' }, { perChild: '6001' }, { 'b.pensionGap': '3001' },
    { children: '7' }, { children: '1.5' }, { 'b.workRate': '63' }, { 'a.homeShare': '105' },
    { 'b.fullTimeIncome': '3599' },
  ];
  for (const changes of broken) assert.deepEqual(decodeShare(link(changes)), { kind: 'invalid' }, JSON.stringify(changes));
  assert.equal(decodeShare(link({ 'a.fullTimeIncome': '6500' })).kind, 'ok', 'unused at a full working rate');
});

test('centimes in older links are rounded', () => {
  const { kind, values } = decodeShare(link({ household: '4321.50', 'a.income': '40000.40', 'a.pensionGap': '-0.4' }));
  assert.equal(kind, 'ok');
  assert.equal(values.household, 4322);
  assert.equal(values['a.income'], 40000);
  assert.ok(Object.is(values['a.pensionGap'], 0));
});

test('unknown keys are ignored', () => {
  const { kind, values, names } = decodeShare(link({ hack: '<script>', '__proto__': 'x', 'c.name': 'Eve' }));
  assert.equal(kind, 'ok');
  assert.deepEqual(values, DEFAULTS);
  assert.deepEqual(names, { a: '', b: '' });
});

test('malformed or hostile links are rejected as a whole', () => {
  const hostile = [
    link({ v: '1' }), link({ v: null }), link({ 'a.income': null }), link({ 'a.income': '' }),
    link({ 'a.income': '<img src=x onerror=alert(1)>' }), link({ 'a.income': 'NaN' }),
    link({ 'a.income': 'Infinity' }), link({ 'a.income': '1e3' }), link({ 'a.income': '9'.repeat(400) }),
    link({ status: 'javascript:alert(1)' }), link({ status: 'constructor' }),
    link({ sharePension: null }), link({ sharePension: 'true' }),
    `${link({})}&a.income=1`, `${link({ 'a.name': 'Eve' })}&a.name=Bob`, '#v=2', '#%E0%A4%A', '#<script>alert(1)</script>', '#=&=&', `#${'a=1&'.repeat(50000)}`,
  ];
  for (const fragment of hostile) assert.deepEqual(decodeShare(fragment), { kind: 'invalid' }, fragment.slice(0, 80));
});

test('empty fragments and page anchors are not share links', () => {
  for (const fragment of ['', '#', '#methods', '#s1']) assert.deepEqual(decodeShare(fragment), { kind: 'none' });
});
