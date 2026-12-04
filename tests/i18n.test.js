/**
 * @file i18n.test.js
 * @description Ensures complete translation key parity across pt-BR, en, and es
 * and verifies template placeholder interpolation.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { I18nManager } from '../src/i18n/I18nManager.js';

/** Flatten nested locale dictionary into dotted key paths. */
function flattenKeys(obj, prefix = '') {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys.sort();
}

test('All locale files share identical translation keys with zero missing strings', () => {
  const baseDir = path.resolve('src/i18n/locales');
  const pt = JSON.parse(fs.readFileSync(path.join(baseDir, 'pt-BR.json'), 'utf8'));
  const en = JSON.parse(fs.readFileSync(path.join(baseDir, 'en.json'), 'utf8'));
  const es = JSON.parse(fs.readFileSync(path.join(baseDir, 'es.json'), 'utf8'));

  const ptKeys = flattenKeys(pt);
  const enKeys = flattenKeys(en);
  const esKeys = flattenKeys(es);

  assert.deepEqual(enKeys, ptKeys, 'English locale keys must match pt-BR');
  assert.deepEqual(esKeys, ptKeys, 'Spanish locale keys must match pt-BR');
});

test('I18nManager interpolates placeholders and switches locales cleanly', () => {
  const i18n = new I18nManager(null, 'pt-BR');
  assert.equal(i18n.t('callouts.waveStart', { wave: 3 }), 'INCIDENTE #3!');

  i18n.setLocale('en');
  assert.equal(i18n.t('callouts.waveStart', { wave: 3 }), 'OUTAGE #3!');

  i18n.setLocale('es');
  assert.equal(i18n.t('callouts.waveStart', { wave: 3 }), '¡INCIDENTE #3!');
});
