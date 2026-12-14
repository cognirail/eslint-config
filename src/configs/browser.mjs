import { builtinModules } from 'node:module';
import globals from 'globals';

// Rules of eslint-plugin-n that describe the Node runtime; browser code runs on the platform the bundler targets.
const NODE_RUNTIME_RULES = [
  'n/no-deprecated-api',
  'n/no-unsupported-features/es-builtins',
  'n/no-unsupported-features/es-syntax',
  'n/no-unsupported-features/node-builtins',
  'n/process-exit-as-throw',
  'n/hashbang',
];

const NODE_BUILTIN_IMPORTS = builtinModules
  .filter((name) => !name.startsWith('_'))
  .flatMap((name) => (name.startsWith('node:') ? [name] : [name, `node:${name}`]));

/**
 * Files that run in a browser: browser globals instead of Node's, no Node runtime rules, and no Node built-in imports.
 *
 * @param {{ files: string[] }} options
 * @returns {import('eslint').Linter.Config[]}
 */
export function browser({ files }) {
  if (files.length === 0) {
    return [];
  }
  return [
    {
      files,
      languageOptions: {
        globals: {
          ...Object.fromEntries(Object.keys(globals.node).map((name) => [name, 'off'])),
          ...globals.browser,
          ...globals.es2025,
        },
      },
      rules: {
        ...Object.fromEntries(NODE_RUNTIME_RULES.map((rule) => [rule, 'off'])),
        'no-restricted-imports': [
          'error',
          {
            paths: NODE_BUILTIN_IMPORTS.map((name) => ({
              name,
              message: 'Browser files cannot import Node built-in modules.',
            })),
          },
        ],
      },
    },
  ];
}
