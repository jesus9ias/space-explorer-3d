import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readConfig, REQUIRED_VARIABLES } from '../lib/config';

const CERTIFICATE = 'arn:aws:acm:us-east-1:111111111111:certificate/made-up';

const COMPLETE = {
  SUBDOMAIN: 'game',
  DOMAIN_NAME: 'example.test',
  HOSTED_ZONE_ID: 'Z00000000000',
  CERTIFICATE_ARN: CERTIFICATE,
  AWS_ACCOUNT_ID: '111111111111',
  AWS_REGION: 'us-east-1',
};

describe('infra configuration', () => {
  it('reads every value from the environment', () => {
    expect(readConfig(COMPLETE)).toEqual({
      subdomain: 'game',
      domainName: 'example.test',
      hostedZoneId: 'Z00000000000',
      certificateArn: CERTIFICATE,
      account: '111111111111',
      region: 'us-east-1',
    });
  });

  it('names every missing or empty variable at once', () => {
    expect(() => readConfig({ ...COMPLETE, SUBDOMAIN: '', HOSTED_ZONE_ID: undefined })).toThrow(
      /SUBDOMAIN.*HOSTED_ZONE_ID/,
    );
  });

  it('refuses a certificate outside us-east-1, which CloudFront cannot use', () => {
    const elsewhere = 'arn:aws:acm:eu-west-1:222222222222:certificate/made-up';
    expect(() => readConfig({ ...COMPLETE, CERTIFICATE_ARN: elsewhere })).toThrow(/us-east-1/);
  });

  it('does not print the values in its errors', () => {
    const elsewhere = 'arn:aws:acm:eu-west-1:222222222222:certificate/made-up';
    expect(() => readConfig({ ...COMPLETE, CERTIFICATE_ARN: elsewhere })).not.toThrow(
      /222222222222/,
    );
  });

  it('documents every variable in .env.example, with no value in it', () => {
    const example = readFileSync(resolve(import.meta.dirname, '../.env.example'), 'utf8');
    for (const name of REQUIRED_VARIABLES) expect(example).toMatch(new RegExp(`^${name}=$`, 'm'));
    const filled = example.split(/\r?\n/).filter((line) => /^[A-Z_]+=.+/.test(line));
    expect(filled).toEqual([]);
  });

  it('keeps the real values and the CDK output out of git', () => {
    const root = resolve(import.meta.dirname, '../..');
    const ignored = execFileSync(
      'git',
      ['check-ignore', 'infra/.env', 'infra/cdk.out/x', 'infra/cdk.context.json'],
      { cwd: root, encoding: 'utf8' },
    );
    expect(ignored.trim().split(/\r?\n/)).toHaveLength(3);
  });
});
