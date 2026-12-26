import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { METHODS } from '../docs/assets/calc.js';
import { FIELDS } from '../docs/assets/state.js';
import { STRINGS } from '../docs/assets/strings.js';

const read = (path) => readFileSync(new URL(`../docs/${path}`, import.meta.url), 'utf8');
const pages = { en: read('index.html'), fr: read('fr/index.html') };
const all = (html, pattern) => [...html.matchAll(pattern)].map((match) => match[1]);
const samePattern = (label, pattern) => test(`pages share the same ${label}`, () => {
  const en = all(pages.en, pattern);
  assert.ok(en.length > 0);
  assert.deepEqual(all(pages.fr, pattern), en);
});

samePattern('section ids', /<section id="([^"]+)"/g);
samePattern('ids', /\sid="([^"]+)"/g);
samePattern('form field names', /<(?:input|select)[^>]*\sname="([^"]+)"/g);
samePattern('external links', /href="(https?:[^"]+)"/g);
samePattern('source citations', /href="#(s\d+)"/g);
samePattern('element structure', /<(\/?[a-z][a-z0-9]*)/g);
samePattern('default values', /\svalue="([^"]+)"/g);

test('pages state the same figures in the research section', () => {
  const figures = (html) => {
    const section = html.slice(html.indexOf('<section id="research"'), html.indexOf('<section id="guide"'));
    return all(section.replace(/<[^>]+>/g, ' '), /(\d+(?:[.,]\d+)?)/g).map((n) => n.replace(',', '.')).sort();
  };
  assert.deepEqual(figures(pages.fr), figures(pages.en));
});

test('strings have the same keys and placeholders in both languages', () => {
  assert.deepEqual(Object.keys(STRINGS.fr), Object.keys(STRINGS.en));
  for (const key of Object.keys(STRINGS.en)) {
    const placeholders = (text) => all(text, /\{(\w+)\}/g).sort();
    assert.deepEqual(placeholders(STRINGS.fr[key]), placeholders(STRINGS.en[key]), key);
  }
});

test('method names match between the pages and the runtime strings', () => {
  for (const [lang, html] of Object.entries(pages)) {
    const names = METHODS.map((key, i) => `${i + 1}. ${STRINGS[lang][`method.${key}`]}`);
    assert.deepEqual(all(html, /<h3>(\d\. [^<]+)<\/h3>/g), names);
  }
});

test('the overview names every method and links to it', () => {
  for (const [lang, html] of Object.entries(pages)) {
    const branches = [...html.matchAll(/<h4><a href="#(method-\d)">([^<]+)<\/a><\/h4>/g)].map(([, id, name]) => [id, name]);
    assert.deepEqual(branches, METHODS.map((key, i) => [`method-${i + 1}`, STRINGS[lang][`method.${key}`]]));
  }
});

test('every simulator field exists in the form', () => {
  const names = new Set(all(pages.en, /<(?:input|select)[^>]*\sname="([^"]+)"/g));
  for (const key of Object.keys(FIELDS)) assert.ok(names.has(key), key);
});

test('amount and rate fields ask for a keyboard without decimals', () => {
  for (const html of Object.values(pages)) {
    assert.doesNotMatch(html, /inputmode="decimal"/);
    assert.equal(all(html, /(inputmode="numeric")/g).length, 12);
  }
});

for (const [lang, html] of Object.entries(pages)) {
  test(`${lang}: language, policy and links`, () => {
    assert.match(html, new RegExp(`<html lang="${lang}">`));
    assert.ok(html.includes(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">`));
    assert.ok(html.includes('<meta name="referrer" content="no-referrer">'));
    assert.doesNotMatch(html, /\sstyle=|\son[a-z]+=|<style|<script(?![^>]*\ssrc=)/, 'nothing inline');
    assert.doesNotMatch(html, /(?:href|src)="\//, 'paths are relative');
    for (const tag of html.match(/<a [^>]*href="https?:[^>]*>/g)) assert.match(tag, /rel="noopener noreferrer"/);
    const ids = all(html, /\sid="([^"]+)"/g);
    assert.equal(new Set(ids).size, ids.length, 'ids are unique');
    for (const id of all(html, /(?:href="#|for="|aria-(?:describedby|labelledby)=")([^"]+)"/g)) {
      assert.ok(ids.includes(id), `#${id} exists`);
    }
  });
}

test('scripts use no storage, network or HTML injection', () => {
  const forbidden = /\b(localStorage|sessionStorage|indexedDB|serviceWorker|fetch|XMLHttpRequest|sendBeacon|WebSocket|innerHTML|outerHTML|insertAdjacentHTML|eval)\b|document\.(cookie|write)/;
  for (const file of readdirSync(new URL('../docs/assets/', import.meta.url))) {
    if (!file.endsWith('.js')) continue;
    assert.doesNotMatch(read(`assets/${file}`), forbidden, file);
  }
});
