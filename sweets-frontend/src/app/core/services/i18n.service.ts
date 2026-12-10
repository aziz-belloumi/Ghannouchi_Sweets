import { Injectable, signal } from '@angular/core';
import { Language, TRANSLATIONS } from '../i18n/translations';

const LANG_STORAGE_KEY = 'gs_lang';

@Injectable({
  providedIn: 'root'
})
export class I18nService {
  private readonly _lang = signal<Language>(this.detectInitialLanguage());
  readonly lang = this._lang.asReadonly();

  constructor() {
    this.syncDocumentLang(this._lang());
  }

  setLanguage(lang: Language): void {
    this._lang.set(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    this.syncDocumentLang(lang);
  }

  toggleLanguage(): void {
    this.setLanguage(this._lang() === 'en' ? 'fr' : 'en');
  }

  t(path: string, params?: Record<string, string | number>): string {
    const dict = TRANSLATIONS[this._lang()];
    const segments = path.split('.');
    let current: unknown = dict;

    for (const seg of segments) {
      if (current && typeof current === 'object' && seg in current) {
        current = (current as Record<string, unknown>)[seg];
      } else {
        return path;
      }
    }

    let result = typeof current === 'string' ? current : path;
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        result = result.replaceAll(`{{${key}}}`, String(value));
      }
    }
    return result;
  }

  private detectInitialLanguage(): Language {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'fr' || saved === 'en') {
        return saved;
      }
    } catch {
      // ignore
    }

    if (typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('fr')) {
      return 'fr';
    }
    return 'en';
  }

  private syncDocumentLang(lang: Language): void {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }
}
