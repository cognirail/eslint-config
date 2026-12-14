import type { Linter } from 'eslint';

export interface DefineConfigOptions {
  /**
   * Absolute path to the directory containing tsconfig.json.
   * Defaults to `process.cwd()`.
   */
  tsconfigRootDir?: string;

  /**
   * Additional global ignore patterns.
   * Extends (does not replace) the built-in defaults:
   * `dist/`, `build/`, `output/`, `node_modules/`, `coverage/`, `.next/`, `.nuxt/`, `.output/`
   */
  ignores?: string[];

  /**
   * Rule overrides applied as the final config object.
   * Useful for relaxing or tightening specific rules per-project.
   *
   * @example
   * defineConfig({ overrides: { 'no-console': 'warn' } })
   */
  overrides?: Record<string, Linter.RuleEntry>;

  /**
   * Disable all type-checked rules. Falls back to `strict` + `stylistic`
   * (non-type-aware variants), which still provides substantial linting.
   * Useful for JS-only projects that don't have a tsconfig.json.
   * @default false
   */
  disableTypeChecked?: boolean;

  /**
   * Additional abbreviations to allow in `unicorn/name-replacements`.
   * Merged with the built-in allowList (args, ctx, db, e2e, Env, env, err, fn, params, Prod, prod, props, ref, req, res, util, utils).
   *
   * @example
   * defineConfig({ abbreviations: { src: true, dest: true } })
   */
  abbreviations?: Record<string, boolean>;

  /**
   * Additional patterns ignored by `unicorn/name-replacements`.
   * Merged with built-in ignores for conventional names such as `*.e2e.ts`.
   *
   * @example
   * defineConfig({ abbreviationIgnore: ['(^|[._-])api($|[._-])'] })
   */
  abbreviationIgnore?: string[];

  /**
   * Maximum depth for `import-x/no-cycle` detection.
   * Higher values catch deeper cycles but slow down linting.
   * @default 3
   */
  maxCycleDepth?: number;

  /**
   * Additional file globs where devDependency imports are allowed
   * (disables `n/no-unpublished-import` and `n/no-unpublished-require`).
   * Merged with the built-in patterns: `*.test.*`, `*.spec.*`, `*.config.*`.
   *
   * @example
   * defineConfig({ testFiles: ['**\/__tests__/**'] })
   */
  testFiles?: string[];

  /**
   * File globs that run in a browser (for example a Vite app's `src/**`).
   * They get browser globals instead of Node's, skip eslint-plugin-n's Node runtime rules
   * (`no-unsupported-features/*`, `no-deprecated-api`, `process-exit-as-throw`, `hashbang`),
   * and may not import Node built-in modules. Build tooling such as `vite.config.ts` stays Node.
   *
   * @example
   * defineConfig({ browserFiles: ['src/**'] })
   */
  browserFiles?: string[];
}

/**
 * Create an opinionated ESLint flat config for TypeScript projects.
 * Designed as AI coding guardrails.
 */
export declare function defineConfig(options?: DefineConfigOptions): Linter.Config[];
