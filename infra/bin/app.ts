#!/usr/bin/env node
import 'dotenv/config';
import { App } from 'aws-cdk-lib';
import { readConfig } from '../lib/config';
import { SiteStack } from '../lib/site-stack';

const STACK_ID = 'SpaceExplorer3dStack';

const { account, region, ...site } = readConfig(process.env);

new SiteStack(new App(), STACK_ID, { ...site, env: { account, region } });
