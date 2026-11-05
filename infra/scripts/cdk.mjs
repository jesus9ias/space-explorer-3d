#!/usr/bin/env node
// Runs the CDK with the values of .env. Only the owner runs this, from a local machine (spec D-15).
import 'dotenv/config';
import { spawnSync } from 'node:child_process';

// A variable left empty in .env must not hide the profile or the credentials file.
for (const [name, value] of Object.entries(process.env)) {
  if (name.startsWith('AWS_') && value === '') delete process.env[name];
}

const [command, ...rest] = process.argv.slice(2);
const profile = process.env.AWS_PROFILE ? ['--profile', process.env.AWS_PROFILE] : [];

const result = spawnSync('cdk', [command, ...profile, ...rest], { stdio: 'inherit', shell: true });
process.exit(result.status ?? 1);
