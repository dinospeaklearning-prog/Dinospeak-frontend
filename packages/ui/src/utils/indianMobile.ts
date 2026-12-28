export const INDIAN_MOBILE_10_REGEX = /^[6-9][0-9]{9}$/;

export type TranslateFn = (en: string, ta: string) => string;

export function extractTenDigitsFromStoredPhone(raw: string | null | undefined): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (s.startsWith('+91')) {
    const rest = s.slice(3).replace(/^[\s-]+/, '');
    if (/^[0-9]{10}$/.test(rest)) return rest;
  }
  if (/^[0-9]{10}$/.test(s)) return s;
  return s.replace(/\D/g, '').slice(0, 10);
}

export function normalizeIndianMobileToPlus91(digits: string): string {
  const trimmed = digits.trim();
  if (/^\+91[6-9][0-9]{9}$/.test(trimmed)) return trimmed;
  if (INDIAN_MOBILE_10_REGEX.test(trimmed)) return `+91${trimmed}`;
  return trimmed;
}

export function formatDisplayIndianMobile(raw: string | null | undefined): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (/^\+91[0-9]{10}$/.test(s)) {
    return `+91 ${s.slice(3)}`;
  }
  if (/^[6-9][0-9]{9}$/.test(s)) {
    return `+91 ${s}`;
  }
  return s;
}

export function validateIndianMobileForSubmit(digits: string, t: TranslateFn): string | null {
  const val = (digits || '').trim();
  if (!val) {
    return t('Please enter your mobile number.', 'உங்கள் கைபேசி எண்ணை உள்ளிடவும்.');
  }
  if (!/^[0-9]+$/.test(val)) {
    return t(
      'Enter a valid Indian mobile number starting with 6, 7, 8 or 9.',
      '6, 7, 8 அல்லது 9-ல் தொடங்கும் சரியான இந்திய கைபேசி எண்ணை உள்ளிடவும்.'
    );
  }
  if (val.length !== 10) {
    return t(
      'Mobile number must contain exactly 10 digits.',
      'கைபேசி எண் சரியாக 10 இலக்கங்கள் இருக்க வேண்டும்.'
    );
  }
  if (!INDIAN_MOBILE_10_REGEX.test(val)) {
    return t(
      'Enter a valid Indian mobile number starting with 6, 7, 8 or 9.',
      '6, 7, 8 அல்லது 9-ல் தொடங்கும் சரியான இந்திய கைபேசி எண்ணை உள்ளிடவும்.'
    );
  }
  return null;
}

export function processStrictIndianMobileChange(
  incomingRaw: string,
  previousDigits: string,
  t: TranslateFn
): { accepted: boolean; nextDigits: string; error: string | null } {
  const raw = incomingRaw ?? '';
  if (raw === '') {
    return { accepted: true, nextDigits: '', error: null };
  }

  // Allow user deletions freely
  if (raw.length < previousDigits.length && /^[0-9]*$/.test(raw)) {
    return { accepted: true, nextDigits: raw, error: null };
  }

  // Single character typed
  if (raw.length === previousDigits.length + 1 && raw.startsWith(previousDigits)) {
    const added = raw.slice(-1);
    if (!/^[0-9]$/.test(added)) {
      return {
        accepted: false,
        nextDigits: previousDigits,
        error: t(
          'Enter digits 0–9 only (no letters, spaces or symbols).',
          'எண்கள் (0–9) மட்டும் உள்ளிடவும்.'
        ),
      };
    }
    if (previousDigits.length >= 10) {
      return {
        accepted: false,
        nextDigits: previousDigits,
        error: t(
          'Mobile number must contain exactly 10 digits.',
          'கைபேசி எண் சரியாக 10 இலக்கங்கள் இருக்க வேண்டும்.'
        ),
      };
    }
    return { accepted: true, nextDigits: raw, error: null };
  }

  // Handle pasted / replaced value safely without silent truncation
  const trimmed = raw.trim();
  let candidate = trimmed;
  if (trimmed.startsWith('+91')) {
    candidate = trimmed.slice(3).replace(/^[\s-]+/, '');
  }

  if (!/^[0-9]+$/.test(candidate)) {
    return {
      accepted: false,
      nextDigits: previousDigits,
      error: t(
        'Enter a valid Indian mobile number starting with 6, 7, 8 or 9.',
        '6, 7, 8 அல்லது 9-ல் தொடங்கும் சரியான இந்திய கைபேசி எண்ணை உள்ளிடவும்.'
      ),
    };
  }
  if (candidate.length > 10) {
    return {
      accepted: false,
      nextDigits: previousDigits,
      error: t(
        'Mobile number must contain exactly 10 digits.',
        'கைபேசி எண் சரியாக 10 இலக்கங்கள் இருக்க வேண்டும்.'
      ),
    };
  }
  return { accepted: true, nextDigits: candidate, error: null };
}
