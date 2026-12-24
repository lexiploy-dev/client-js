/** Messages of one locale and namespace: flat i18next keys to strings. */
export type Messages = Record<string, string>;

/** Anything with async or sync getItem/setItem, such as localStorage or React Native AsyncStorage. */
export interface LexiployStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): void | Promise<void>;
}

export interface LexiployOptions {
  /** Project slug in Lexiploy, for example "shop". */
  project: string;
  /** Environment to load, default "production". */
  environment?: string;
  /** CDN base URL, default "https://lexiploy.com". */
  cdn?: string;
  /** How long a loaded file is used before revalidation, in milliseconds. Default 60000. */
  ttl?: number;
  /** Messages used when the CDN is unreachable and nothing is cached: { [locale]: { [namespace]: messages } }. */
  fallback?: Record<string, Record<string, Messages>>;
  /** Keeps the last good copy across restarts. */
  storage?: LexiployStorage | null;
  /** fetch implementation, default globalThis.fetch. */
  fetch?: typeof fetch;
  /** Extra options for every fetch call. */
  fetchOptions?: RequestInit;
}

/** i18next backend plugin returned by `backend()`. */
export interface LexiployBackend {
  type: "backend";
  init(): void;
  read(language: string, namespace: string, callback: (error: unknown, data: Messages | false) => void): void;
}

export interface Lexiploy {
  /**
   * Messages for one locale and namespace; never throws. A locale or namespace with characters other than
   * letters, digits, "-", "_", "@" and "." (or starting with ".") is not fetched: `fallback` or {} is returned.
   */
  load(locale: string, ns?: string): Promise<Messages>;
  /** i18next backend plugin: `i18next.use(lx.backend())`. */
  backend(): LexiployBackend;
  /** Replaces {{var}} like i18next does, for use without i18next. */
  format(text: string | null | undefined, vars?: Record<string, unknown>): string;
  /** Picks key_one/_few/… by Intl.PluralRules; falls back to key_other, then key. */
  plural(messages: Messages, key: string, count: number, locale: string): string | undefined;
  /** CDN URL of a locale and namespace file. */
  url(locale: string, ns: string): string;
}

export function createLexiploy(options: LexiployOptions): Lexiploy;
