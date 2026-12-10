import { HttpErrorResponse } from '@angular/common/http';
import { I18nService } from '../services/i18n.service';

/**
 * The API answers business errors as { error, code }. Shows the code's translation
 * when there is one, so customers never see raw codes or English-only server text.
 */
export function apiErrorMessage(err: unknown, i18n: I18nService, fallbackKey: string): string {
  if (err instanceof HttpErrorResponse) {
    const code: unknown = err.error?.code;
    if (typeof code === 'string') {
      const key = `apiErrors.${code}`;
      const translated = i18n.t(key);
      if (translated !== key) {
        return translated;
      }
    }
  }
  return i18n.t(fallbackKey);
}
