const ABSOLUTE_URL = /^(?:[a-z][a-z\d+.-]*:)?\/\//i;
const SCHEME = /^[a-z][a-z\d+.-]*:/i;

function normalizedBase(): string {
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? base : `${base}/`;
}

function encodePart(value: string): string {
  // Preserve valid existing escapes; encode bare `%`, spaces, non-ASCII, and
  // other characters that are unsafe in a URL path/query. Done char-by-char
  // (not via encodeURI) so escapes we insert are never re-encoded.
  let out = '';
  const chars = Array.from(value);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === '%') {
      const hex = (chars[i + 1] ?? '') + (chars[i + 2] ?? '');
      if (/^[0-9a-fA-F]{2}$/.test(hex)) {
        out += `%${hex}`;
        i += 2;
      } else {
        out += '%25';
      }
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    if (code <= 0x20 || code === 0x7f || code > 0x7e || '"<>\\^`{|}'.includes(ch)) {
      // Percent-encode the UTF-8 bytes of this code point.
      const bytes = new TextEncoder().encode(ch);
      for (const b of bytes) out += `%${b.toString(16).toUpperCase().padStart(2, '0')}`;
    } else {
      out += ch;
    }
  }
  return out;
}

function encodePathname(pathname: string): string {
  return pathname.split('/').map(encodePart).join('/');
}

function encodeSuffix(suffix: string): string {
  return encodePart(suffix);
}

/**
 * Resolve a path under Vite `public/` for the configured base.
 *
 * Vite's `base: './'` is preserved for JS/CSS bundles. Image and data files in
 * `public/` need an explicit deployment-base prefix because root-absolute
 * asset URLs (leading slash) escape a GitHub Pages project subpath such as
 * `/with-duc-dao/`. Relative `./assets/...` values are also normalized so
 * callers may pass catalog paths stored without the deployment prefix.
 */
export function publicAssetUrl(path: string | null | undefined): string {
  const value = String(path ?? '').trim();
  if (!value || ABSOLUTE_URL.test(value) || SCHEME.test(value) || value.startsWith('#')) {
    return value;
  }

  const suffixStart = value.search(/[?#]/);
  const rawPath = suffixStart >= 0 ? value.slice(0, suffixStart) : value;
  const suffix = suffixStart >= 0 ? value.slice(suffixStart) : '';
  const relativePath = rawPath.replace(/^\.?\//, '');

  return `${normalizedBase()}${encodePathname(relativePath)}${encodeSuffix(suffix)}`;
}
