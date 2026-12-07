import { chromium, type Browser, type Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, resolve } from 'node:path';
import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY } from '../lib/constants';

// The CSP only exists on the deployed site, so nothing else would catch a page that it breaks.
// This serves the real build with the real header, and plays it in a browser.

const DIST = resolve(import.meta.dirname, '../../frontend/dist');
const TIMEOUT = 120_000;

const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.flac': 'audio/flac',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.md': 'text/plain',
};

declare global {
  interface Window {
    __violations: string[];
  }
}

let server: Server;
let browser: Browser;
let page: Page;
let url: string;
let errors: string[];
let workers: number;

beforeAll(async () => {
  if (!existsSync(join(DIST, 'index.html'))) {
    throw new Error('No frontend build. Run "npm run build -w frontend" first.');
  }
  server = createServer((request, response) => {
    const pathname = new URL(request.url!, 'http://localhost').pathname;
    const file = join(DIST, pathname === '/' ? 'index.html' : pathname);
    if (!file.startsWith(DIST) || !existsSync(file)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, {
      'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
      'Content-Security-Policy': CONTENT_SECURITY_POLICY,
    });
    response.end(readFileSync(file));
  });
  await new Promise<void>((done) => server.listen(0, done));
  url = `http://localhost:${(server.address() as AddressInfo).port}/`;
  browser = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
}, TIMEOUT);

afterAll(async () => {
  await browser?.close();
  server?.close();
});

beforeEach(async () => {
  page = await browser.newPage({ locale: 'es-MX' });
  errors = [];
  workers = 0;
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('worker', () => (workers += 1));
  await page.addInitScript(() => {
    window.__violations = [];
    document.addEventListener('securitypolicyviolation', (event) => {
      window.__violations.push(`${event.violatedDirective}: ${event.blockedURI}`);
    });
  });
});

afterEach(async () => {
  await page.close();
});

const violations = () => page.evaluate(() => window.__violations);

describe('the build under the CSP', () => {
  it(
    'plays the intro with nothing blocked',
    async () => {
      await page.goto(url);
      await page.getByRole('button', { name: 'Saltar' }).waitFor({ timeout: 30_000 });
      await page.waitForTimeout(2000);
      expect(await violations()).toEqual([]);
      expect(errors).toEqual([]);
    },
    TIMEOUT,
  );

  it(
    'draws a mission, with its sound and its worker, with nothing blocked',
    async () => {
      let sounds = 0;
      page.on('response', (response) => {
        if (response.ok() && /\/assets\/audio\/.+\.flac$/.test(response.url())) sounds += 1;
      });
      await page.goto(url);
      await page.getByRole('button', { name: 'Saltar' }).click();
      await page.getByRole('button', { name: 'Jugar', exact: true }).first().click();
      await page.getByRole('button', { name: 'Despegar' }).click();
      await page.locator('canvas').waitFor({ timeout: 60_000 });
      await page.waitForTimeout(3000);
      expect(await violations()).toEqual([]);
      expect(errors).toEqual([]);
      expect(workers).toBeGreaterThan(0);
      expect(sounds).toBeGreaterThan(0);
    },
    TIMEOUT,
  );
});
