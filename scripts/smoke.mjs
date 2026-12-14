import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ESLint } from 'eslint';
import { defineAgentConfig } from '../src/agent.mjs';
import { defineConfig } from '../src/index.mjs';

const root = await mkdtemp(path.join(tmpdir(), 'cognirail-eslint-config-smoke-'));

try {
  await mkdir(path.join(root, 'src', 'agent', 'runtime'), { recursive: true });
  await mkdir(path.join(root, 'src', 'features'), { recursive: true });
  await writeFile(
    path.join(root, 'tsconfig.json'),
    JSON.stringify(
      {
        compilerOptions: {
          strict: true,
          target: 'ES2022',
          module: 'NodeNext',
          moduleResolution: 'NodeNext',
          skipLibCheck: true,
        },
        include: ['src/**/*.ts'],
      },
      null,
      2,
    ),
  );

  const eslint = new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: defineAgentConfig({
      tsconfigRootDir: root,
      boundaries: [
        {
          publicAlias: '@agent/runtime',
          internalGlobs: ['src/agent/runtime/**'],
          consumers: ['src/**/*.ts'],
        },
      ],
    }),
  });

  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'main.tool.ts'),
    `export function mainTool(): string {
  return 'ok';
}
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'main.prompt.ts'),
    `export const mainPrompt = 'Answer directly.';
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'const-assertion.prompt.ts'),
    `export const prompt = 'hello' as const;
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'factory.prompt.ts'),
    `export const buildPrompt = (): string => 'hello';
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 're-export.prompt.ts'),
    `const prompt = 'hello';

export { prompt };
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'default-literal.prompt.ts'),
    `export default 'hello';
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'default-identifier.prompt.ts'),
    `const prompt = 'hello';

export default prompt;
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'default-factory.prompt.ts'),
    `const buildPrompt = (): string => 'hello';

export default buildPrompt;
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'bad-name.bad.ts'),
    `export function run(): string {
  return 'bad';
}
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'bad.prompt.ts'),
    `export const count = 1;
`,
  );
  await writeFile(
    path.join(root, 'src', 'agent', 'runtime', 'bad.executor.ts'),
    `function helper(): string {
  return 'internal';
}

export const marker = helper();
`,
  );
  await writeFile(
    path.join(root, 'src', 'features', 'deep-import.ts'),
    `import { mainTool } from '@agent/runtime/main.tool';

export function run(): string {
  return mainTool();
}
`,
  );
  await writeFile(
    path.join(root, 'src', 'features', 'inline-disable.ts'),
    `/* eslint-disable no-console */
export function run(): string {
  return 'ok';
}
`,
  );

  await writeFile(
    path.join(root, 'src', 'features', 'braceless-if.ts'),
    `export function run(flag: boolean): string {
  if (flag) return 'yes';
  return 'no';
}
`,
  );

  const results = await eslint.lintFiles(['src/**/*.ts']);
  const byFile = new Map(
    results.map((result) => [result.filePath.replaceAll('\\', '/').split('/').at(-1), result]),
  );

  assert.equal(byFile.get('main.tool.ts').messages.length, 0);
  assert.equal(byFile.get('main.prompt.ts').messages.length, 0);
  assert.equal(byFile.get('const-assertion.prompt.ts').messages.length, 0);
  assert.equal(byFile.get('factory.prompt.ts').messages.length, 0);
  assert.equal(byFile.get('re-export.prompt.ts').messages.length, 0);
  assert.equal(byFile.get('default-literal.prompt.ts').messages.length, 0);
  assert.equal(byFile.get('default-identifier.prompt.ts').messages.length, 0);
  assert.equal(byFile.get('default-factory.prompt.ts').messages.length, 0);
  assert.ok(
    byFile
      .get('bad-name.bad.ts')
      .messages.some((message) => message.ruleId === 'role-naming/allowed-suffix'),
  );
  assert.ok(
    byFile
      .get('bad.prompt.ts')
      .messages.some((message) => message.ruleId === 'role-naming/suffix-kind'),
  );
  assert.ok(
    byFile
      .get('bad.executor.ts')
      .messages.some((message) => message.ruleId === 'role-naming/suffix-kind'),
  );
  assert.ok(
    byFile
      .get('deep-import.ts')
      .messages.some((message) => message.ruleId === '@typescript-eslint/no-restricted-imports'),
  );
  assert.ok(
    byFile
      .get('inline-disable.ts')
      .messages.some((message) => message.ruleId === 'ai-guardrails/no-inline-eslint-config'),
  );
  // base turns curly on; the prettier preset that runs last must not switch it back off
  assert.ok(byFile.get('braceless-if.ts').messages.some((message) => message.ruleId === 'curly'));

  // import-x/no-duplicates 与 consistent-type-imports 的修复同轮叠加会写出非法的
  // `import type Shape, { makeShape }`（TS1363）；import-x 4.19.0 起不再叠加
  await writeFile(
    path.join(root, 'src', 'features', 'shape.ts'),
    `export default class Shape {
  readonly kind = 'shape';
}

export function makeShape(): Shape {
  return new Shape();
}
`,
  );
  const mixedImports = path.join(root, 'src', 'features', 'mixed-imports.ts');
  await writeFile(
    mixedImports,
    `import Shape from './shape.js';
import { makeShape } from './shape.js';

export const shape: Shape = makeShape();
`,
  );
  const fixerOptions = {
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: defineConfig({ tsconfigRootDir: root }),
  };
  // 两条规则都要报出可修复的问题，否则下面的断言测不到「同轮叠加」
  const [unfixed] = await new ESLint(fixerOptions).lintFiles([mixedImports]);
  for (const ruleId of ['import-x/no-duplicates', '@typescript-eslint/consistent-type-imports']) {
    assert.ok(
      unfixed.messages.some((message) => message.ruleId === ruleId && message.fix),
      ruleId,
    );
  }
  const [fixed] = await new ESLint({ ...fixerOptions, fix: true }).lintFiles([mixedImports]);
  assert.equal(fixed.fatalErrorCount, 0);
  assert.match(fixed.output, /^import type Shape from '\.\/shape\.js';$/m);
  assert.doesNotMatch(fixed.output, /import type \w+\s*,/);

  // browserFiles: browser globals such as navigator pass, Node built-in imports fail, other files stay Node
  await mkdir(path.join(root, 'src', 'web'), { recursive: true });
  const languageSource = `export function language(): string {
  return navigator.language;
}
`;
  const browserFile = path.join(root, 'src', 'web', 'language.ts');
  const nodeFile = path.join(root, 'src', 'features', 'language.ts');
  const builtinImportFile = path.join(root, 'src', 'web', 'read-file.ts');
  await writeFile(browserFile, languageSource);
  await writeFile(nodeFile, languageSource);
  await writeFile(
    builtinImportFile,
    `import { readFileSync } from 'node:fs';

export const read = (file: string): string => readFileSync(file, 'utf8');
`,
  );
  const [browserResult, nodeResult, builtinImportResult] = await new ESLint({
    cwd: root,
    overrideConfigFile: true,
    overrideConfig: defineConfig({ tsconfigRootDir: root, browserFiles: ['src/web/**'] }),
  }).lintFiles([browserFile, nodeFile, builtinImportFile]);
  // the Node copy proves the rule fires on this source, so the browser assertion is not vacuous
  assert.ok(
    nodeResult.messages.some(
      (message) => message.ruleId === 'n/no-unsupported-features/node-builtins',
    ),
  );
  assert.deepEqual(browserResult.messages, []);
  assert.ok(
    builtinImportResult.messages.some((message) => message.ruleId === 'no-restricted-imports'),
  );

  const baseConfig = defineConfig({ disableTypeChecked: true });
  assert.ok(baseConfig.length > 0);
  process.stdout.write('smoke ok\n');
} finally {
  await rm(root, { recursive: true, force: true });
}
