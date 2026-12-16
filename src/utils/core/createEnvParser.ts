import { constantCase } from 'change-case';

export type EnvDict = Record<string, string>;

/**
 * Convenient factory to parse and read environment variables.
 *
 * * Accepts any case for the env key,
 *   such as `SOME_ENV_VARIABLE`, `some-env-variable`, and `SomeEnvVariable`.
 *   - Keys are uppercased w/ `locale: false` (i.e., `toUpperCase()` instead of `toLocaleUpperCase()`),
 *     otherwise under a Turkish (or Azerbaijani) locale, `'i'` uppercases to `'İ'` & every key containing an `i`
 *     (e.g., `indexed-db-name` -> `İNDEXED_DB_NAME`) would miss its entry in the `dict`.
 * * For Webpack and similar bundlers, you'll need to provide a `dict` since the bundler
 *   will directly replace any mention of `process.env.NODE_ENV` (for instance) with the actual value.
 *   - You won't be able to access `process.env` like an object in Node.js environments,
 *     as `process.env` will be `undefined` during runtime.
 *
 * @since 0.1.0
 */
export const createEnvParser = (
  dict: EnvDict = process.env,
  debugKey = 'DEBUG',
) => {
  const env = <T extends string = string>(
    key: string,
    defaultValue = '',
  ): T => (dict?.[constantCase(key, { locale: false })] || defaultValue) as T;

  env.dict = (shallow?: boolean) => (shallow ? { ...dict } : dict);

  // env type parsers
  env.int = <T extends number = number>(
    key: string,
    defaultValue = 0,
  ): T => (parseInt(env(key), 10) || defaultValue) as T;

  env.float = <T extends number = number>(
    key: string,
    defaultValue = 0,
  ): T => (parseFloat(env(key)) || defaultValue) as T;

  env.bool = (
    key: string,
  ): boolean => env(key, 'false').toLowerCase() === 'true';

  // env utilities
  env.exists = (
    key: string,
  ): boolean => constantCase(key) in dict;

  env.debug = (
    debugSubKey: string,
  ): boolean => [
    dict?.NODE_ENV,
    process.env.NODE_ENV,
  ].includes('development') && env.bool(`${debugKey}_${constantCase(debugSubKey)}`);

  env.cmp = (
    key: string,
    testValue: string,
  ): boolean => env(key) === testValue;

  return env;
};
