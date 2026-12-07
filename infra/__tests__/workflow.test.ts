import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Step {
  name?: string;
  run?: string;
  uses?: string;
  with?: Record<string, string>;
  env?: Record<string, string>;
}

const path = resolve(import.meta.dirname, '../../.github/workflows/deploy-frontend.yml');
const text = readFileSync(path, 'utf8');
const workflow = parse(text);
const jobs = Object.values(workflow.jobs) as { steps: Step[] }[];
const steps = jobs.flatMap((job) => job.steps);

const firstStep = (pattern: RegExp) => steps.findIndex((step) => pattern.test(step.run ?? ''));

describe('frontend workflow', () => {
  it('runs on every new commit on main, and on nothing else (D-33)', () => {
    expect(workflow.on).toEqual({ push: { branches: ['main'] } });
  });

  it('publishes only after CI has passed', () => {
    const ci = firstStep(/^npm run ci$/m);
    const publish = firstStep(/aws s3 sync/);
    expect(ci).toBeGreaterThanOrEqual(0);
    expect(publish).toBeGreaterThan(ci);
  });

  it('installs the browser that CI needs', () => {
    expect(firstStep(/playwright install/)).toBeLessThan(firstStep(/^npm run ci$/m));
    expect(firstStep(/playwright install/)).toBeGreaterThanOrEqual(0);
  });

  it('never touches the infrastructure, which deploys only from a local machine (D-15)', () => {
    const commands = steps.map((step) => step.run ?? '').join('\n');
    expect(commands).not.toMatch(/\bcdk\b/);
    expect(commands).not.toMatch(/npm run (deploy|destroy|bootstrap)/);
  });

  it('takes every AWS value from a secret', () => {
    const credentials = steps.find((step) => step.uses?.startsWith('aws-actions/'));
    for (const value of Object.values(credentials!.with!)) {
      expect(value).toMatch(/^\$\{\{ secrets\.[A-Z_]+ \}\}$/);
    }
    expect(text).toContain('secrets.BUCKET_NAME');
    expect(text).toContain('secrets.DISTRIBUTION_ID');
    expect(text).not.toMatch(/AKIA|\d{12}|us-east-1/);
  });

  it('builds the credits from repository variables, with no value in the workflow (spec 8.1)', () => {
    const ci = steps[firstStep(/^npm run ci$/m)]!;
    expect(ci.env).toEqual({
      VITE_CREDITS_AUTHOR: '${{ secrets.CREDITS_AUTHOR }}',
      VITE_CREDITS_SITE_URL: '${{ secrets.CREDITS_SITE_URL }}',
      VITE_CREDITS_REPO_URL: '${{ secrets.CREDITS_REPO_URL }}',
    });
  });

  it('caches hashed files for good, and makes the rest revalidate (D-34)', () => {
    const hashed = steps[firstStep(/aws s3 sync \S*assets/)]!.run!;
    const rest = steps[firstStep(/--exclude "?assets\/\*/)]!.run!;
    expect(hashed).toContain('immutable');
    expect(rest).toContain('no-cache');
    expect(rest).toContain('--delete');
  });

  it('uploads what the new page needs before the page, and removes old files last', () => {
    const hashed = firstStep(/aws s3 sync \S*assets/);
    const rest = firstStep(/--exclude "?assets\/\*/);
    const invalidate = firstStep(/create-invalidation/);
    const cleanup = steps.findLastIndex((step) => /aws s3 sync .*--delete/s.test(step.run ?? ''));
    expect(hashed).toBeLessThan(rest);
    expect(rest).toBeLessThan(invalidate);
    expect(invalidate).toBeLessThan(cleanup);
    expect(steps[hashed]!.run).not.toContain('--delete');
  });

  it('only reads the repository', () => {
    expect(workflow.permissions).toEqual({ contents: 'read' });
  });
});
