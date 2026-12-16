import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { createEnvParser } from './createEnvParser';

const dict = {
  INDEXED_DB_NAME: 'showdex',
  INDEXED_DB_VERSION: '4',
  PACKAGE_VERSION: '1.4.2',
  SOME_FLAG: 'true',
};

describe('createEnvParser()', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('reads keys in any case', () => {
    const env = createEnvParser(dict);

    expect(env('INDEXED_DB_NAME')).toBe('showdex');
    expect(env('indexed-db-name')).toBe('showdex');
    expect(env('indexedDbName')).toBe('showdex');
    expect(env.int('indexed-db-version', 1)).toBe(4);
    expect(env.bool('some-flag')).toBe(true);
  });

  it('falls back to the default value for unknown keys', () => {
    const env = createEnvParser(dict);

    expect(env('does-not-exist', 'fallback')).toBe('fallback');
  });

  it('still finds keys containing an "i" under a Turkish default locale', () => {
    // simulate a runtime whose default locale is Turkish (e.g., Chrome w/ its UI language set to Turkish),
    // where 'i'.toLocaleUpperCase() returns 'İ' (U+0130) instead of 'I'
    const { toLocaleUpperCase, toLocaleLowerCase } = String.prototype;

    vi.spyOn(String.prototype, 'toLocaleUpperCase').mockImplementation(function upper(
      this: string,
      locales?: Intl.LocalesArgument,
    ) {
      return toLocaleUpperCase.call(this, locales ?? 'tr');
    });

    vi.spyOn(String.prototype, 'toLocaleLowerCase').mockImplementation(function lower(
      this: string,
      locales?: Intl.LocalesArgument,
    ) {
      return toLocaleLowerCase.call(this, locales ?? 'tr');
    });

    expect('i'.toLocaleUpperCase()).toBe('İ'); // sanity check that the mock is in effect

    const env = createEnvParser(dict);

    expect(env('indexed-db-name')).toBe('showdex');
    expect(env.int('indexed-db-version', 1)).toBe(4);
    expect(env('package-version')).toBe('1.4.2');
  });
});
