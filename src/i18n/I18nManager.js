/**
 * @file I18nManager.js
 * @description Internationalization service supporting pt-BR, en, and es.
 * Resolves dotted translation keys, supports `{var}` template interpolation,
 * persists selected language in localStorage, and updates `[data-i18n]` DOM nodes.
 */

import ptBR from './locales/pt-BR.json' with { type: 'json' };
import en from './locales/en.json' with { type: 'json' };
import es from './locales/es.json' with { type: 'json' };

/** @type {Record<string, object>} Bundled locale dictionaries */
const LOCALES = {
  'pt-BR': ptBR,
  en,
  es
};

const STORAGE_KEY = 'noc_warriors_locale';

/**
 * Translates UI strings and notifies subscribers when the active locale changes.
 */
export class I18nManager {
  /**
   * @param {import('../core/EventBus.js').EventBus | null} [eventBus=null] - Optional event bus.
   * @param {string | null} [initialLocale=null] - Optional forced locale for tests.
   */
  constructor(eventBus = null, initialLocale = null) {
    this.eventBus = eventBus;
    this.locale = this._resolveInitialLocale(initialLocale);
  }

  /**
   * List supported locale codes.
   * @returns {string[]} Array of available locale codes.
   */
  getAvailableLocales() {
    return Object.keys(LOCALES);
  }

  /**
   * Switch active locale, persist preference, and refresh bound DOM elements.
   * @param {string} locale - Target locale code ('pt-BR', 'en', or 'es').
   */
  setLocale(locale) {
    if (!LOCALES[locale]) return;
    this.locale = locale;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, locale);
      }
    } catch {
      // Ignore storage quota / privacy mode errors
    }

    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      this.translateDOM();
    }

    if (this.eventBus) {
      this.eventBus.emit('i18n:changed', { locale });
    }
  }

  /**
   * Translate a dotted key with optional `{placeholder}` interpolation.
   * Falls back to pt-BR and finally the raw key string if missing.
   * @param {string} key - Dotted key path (e.g., 'hud.wave').
   * @param {Record<string, string | number>} [params={}] - Interpolation variables.
   * @returns {string} Localized string.
   */
  t(key, params = {}) {
    const raw =
      this._lookup(LOCALES[this.locale], key) ??
      this._lookup(LOCALES['pt-BR'], key) ??
      key;

    if (typeof raw !== 'string') return key;

    return raw.replace(/\{(\w+)\}/g, (_, token) =>
      Object.prototype.hasOwnProperty.call(params, token)
        ? String(params[token])
        : `{${token}}`
    );
  }

  /**
   * Apply current translations to all DOM elements carrying `[data-i18n]`
   * or `[data-i18n-aria]` attributes.
   * @param {ParentNode} [root=document] - Subtree root to translate.
   */
  translateDOM(root = document) {
    if (!root) return;
    const textNodes = root.querySelectorAll('[data-i18n]');
    for (const el of textNodes) {
      const key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = this.t(key);
      }
    }

    const ariaNodes = root.querySelectorAll('[data-i18n-aria]');
    for (const el of ariaNodes) {
      const key = el.getAttribute('data-i18n-aria');
      if (key) {
        el.setAttribute('aria-label', this.t(key));
      }
    }

    const phNodes = root.querySelectorAll('[data-i18n-placeholder]');
    for (const el of phNodes) {
      const key = el.getAttribute('data-i18n-placeholder');
      if (key) {
        el.setAttribute('placeholder', this.t(key));
      }
    }
  }

  /**
   * Determine startup locale from explicit argument, localStorage, or browser language.
   * @param {string | null} explicit - Optional override locale.
   * @returns {string} Validated locale key.
   */
  _resolveInitialLocale(explicit) {
    if (explicit && LOCALES[explicit]) return explicit;

    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved && LOCALES[saved]) return saved;
      }
    } catch {
      // Ignore storage restrictions
    }

    if (typeof navigator !== 'undefined' && navigator.language) {
      const lang = navigator.language.toLowerCase();
      if (lang.startsWith('pt')) return 'pt-BR';
      if (lang.startsWith('es')) return 'es';
      if (lang.startsWith('en')) return 'en';
    }

    return 'pt-BR';
  }

  /**
   * Traverse nested locale objects using a dotted path.
   * @param {object} dict - Locale dictionary root.
   * @param {string} key - Dotted key path.
   * @returns {string | undefined} Found translation string.
   */
  _lookup(dict, key) {
    const parts = key.split('.');
    let cursor = dict;
    for (const part of parts) {
      if (cursor && typeof cursor === 'object' && part in cursor) {
        cursor = cursor[part];
      } else {
        return undefined;
      }
    }
    return typeof cursor === 'string' ? cursor : undefined;
  }
}
