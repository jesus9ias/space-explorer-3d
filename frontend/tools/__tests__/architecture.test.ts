// @vitest-environment node
import { join } from 'node:path';
import { ESLint } from 'eslint';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const root = process.cwd();
const eslint = new ESLint({ cwd: root });

async function ruleIds(file: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: join(root, file) });
  return (result?.messages ?? []).map((message) => message.ruleId ?? 'fatal');
}

const IMPORT_RULE = '@typescript-eslint/no-restricted-imports';

async function isBlocked(file: string, statement: string): Promise<boolean> {
  return (await ruleIds(file, `${statement}\nexport const used = x;\n`)).includes(IMPORT_RULE);
}

const value = (path: string) => `import { x } from '${path}';`;
const type = (path: string) => `import type { x } from '${path}';`;

describe('T-ARCH: layer import rules', () => {
  it.each([
    ['src/core/a.ts', type('../content/types')],
    ['src/core/a.ts', value('simplex-noise')],
    ['src/core/flight/a.ts', value('../terrain/b')],
    ['src/meta/a.ts', type('../core/types')],
    ['src/meta/a.ts', value('../content/levels')],
    ['src/content/a.ts', value('zod')],
    ['src/render/a.ts', value('three')],
    ['src/render/a.ts', value('../core/mission')],
    ['src/render/a.ts', value('../content/levels')],
    ['src/ui/a.tsx', value('react')],
    ['src/ui/a.tsx', value('react-i18next')],
    ['src/ui/a.tsx', value('../content/levels')],
    ['src/ui/a.tsx', type('../core/types')],
    ['src/ui/a.tsx', type('../meta/types')],
    ['src/intro/a.tsx', value('react')],
    ['src/intro/a.tsx', value('../content/levels')],
    ['src/app/a.ts', value('../render/views')],
    ['src/app/a.ts', value('../ui/hud')],
    ['src/app/a.ts', value('three')],
    ['tools/a.ts', value('../src/core/mission')],
    ['tools/a.ts', value('../src/meta/loadout')],
    ['src/core/__tests__/a.test.ts', value('../../render/views')],
  ])('%s may use: %s', async (file, statement) => {
    expect(await isBlocked(file, statement)).toBe(false);
  });

  it.each([
    ['src/core/a.ts', value('../content/levels')],
    ['src/core/a.ts', value('../meta/loadout')],
    ['src/core/a.ts', value('../render/views')],
    ['src/core/a.ts', value('../ui/hud')],
    ['src/core/a.ts', value('../intro/scene')],
    ['src/core/a.ts', value('../app/loop')],
    ['src/core/flight/a.ts', value('../../render/views')],
    ['src/core/a.ts', value('three')],
    ['src/core/a.ts', value('react')],
    ['src/meta/a.ts', value('../core/mission')],
    ['src/meta/a.ts', value('../render/views')],
    ['src/meta/a.ts', value('../ui/hud')],
    ['src/meta/a.ts', value('../app/loop')],
    ['src/meta/a.ts', value('three')],
    ['src/meta/a.ts', value('react')],
    ['src/content/a.ts', value('../core/mission')],
    ['src/content/a.ts', type('../core/types')],
    ['src/content/a.ts', value('react')],
    ['src/render/a.ts', value('../meta/loadout')],
    ['src/render/a.ts', value('../ui/hud')],
    ['src/render/a.ts', value('../intro/scene')],
    ['src/render/a.ts', value('../app/loop')],
    ['src/render/a.ts', value('react')],
    ['src/ui/a.tsx', value('../core/mission')],
    ['src/ui/a.tsx', value('../meta/loadout')],
    ['src/ui/a.tsx', value('../render/views')],
    ['src/ui/a.tsx', value('../intro/scene')],
    ['src/ui/a.tsx', value('../app/loop')],
    ['src/ui/a.tsx', value('three')],
    ['src/ui/a.tsx', value('three/addons/x.js')],
    ['src/intro/a.tsx', value('../core/mission')],
    ['src/intro/a.tsx', value('../meta/loadout')],
    ['src/intro/a.tsx', value('../render/views')],
    ['src/intro/a.tsx', value('../ui/hud')],
    ['src/intro/a.tsx', value('../app/loop')],
    ['src/intro/a.tsx', value('three')],
    ['tools/a.ts', value('../src/render/views')],
    ['tools/a.ts', value('../src/ui/hud')],
    ['tools/a.ts', value('../src/intro/scene')],
    ['tools/a.ts', value('../src/app/loop')],
  ])('%s may not use: %s', async (file, statement) => {
    expect(await isBlocked(file, statement)).toBe(true);
  });
});

describe('T-ARCH: forbidden code', () => {
  it.each([
    ['src/core/a.ts', 'export const a = Math.random();'],
    ['src/core/a.ts', 'export const a = Date.now();'],
    ['src/core/a.ts', 'export const a = performance.now();'],
    ['src/core/a.ts', 'export const a = new Date();'],
    ['src/meta/a.ts', 'export const a = Math.random();'],
    ['src/meta/a.ts', 'export const a = Date.now();'],
  ])('%s has no clock or Math.random: %s', async (file, code) => {
    expect(await ruleIds(file, code)).not.toEqual([]);
  });

  it.each([
    ['src/app/a.ts', 'export const set = (e: Element) => { e.innerHTML = "x"; };'],
    ['src/ui/a.tsx', 'export const A = () => <p dangerouslySetInnerHTML={{ __html: "x" }} />;'],
    ['src/app/a.ts', 'export const a = eval("1");'],
    ['src/app/a.ts', 'export const a = new Function("return 1");'],
  ])('%s cannot use: %s', async (file, code) => {
    expect(await ruleIds(file, code)).not.toEqual([]);
  });
});

describe('T-ARCH: pure layers build with no DOM types', () => {
  function diagnosticsForProbe(code: string): string[] {
    const configPath = join(root, 'tsconfig.pure.json');
    const parsed = ts.getParsedCommandLineOfConfigFile(configPath, undefined, {
      ...ts.sys,
      onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
        throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
      },
    });
    if (!parsed) throw new Error('Cannot parse tsconfig.pure.json');

    const probe = join(root, 'src/core/__probe__.ts').replaceAll('\\', '/');
    const host = ts.createCompilerHost(parsed.options);
    const { fileExists, readFile, getSourceFile } = host;
    host.fileExists = (file) => file === probe || fileExists(file);
    host.readFile = (file) => (file === probe ? code : readFile(file));
    host.getSourceFile = (file, languageVersion) =>
      file === probe
        ? ts.createSourceFile(file, code, languageVersion)
        : getSourceFile(file, languageVersion);

    const program = ts.createProgram([probe], parsed.options, host);
    return ts
      .getPreEmitDiagnostics(program)
      .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'));
  }

  it('rejects document and window', () => {
    const messages = diagnosticsForProbe(
      'export const a = document.title;\nexport const b = window.name;\n',
    );
    expect(messages.join('\n')).toContain("Cannot find name 'document'");
    expect(messages.join('\n')).toContain("Cannot find name 'window'");
  });

  it('accepts plain TypeScript', () => {
    expect(diagnosticsForProbe('export const a: number = Math.sqrt(4);\n')).toEqual([]);
  });
});
