const CERTIFICATE_REGION = 'us-east-1';

export const REQUIRED_VARIABLES = [
  'SUBDOMAIN',
  'DOMAIN_NAME',
  'HOSTED_ZONE_ID',
  'CERTIFICATE_ARN',
  'AWS_ACCOUNT_ID',
  'AWS_REGION',
] as const;

type Variable = (typeof REQUIRED_VARIABLES)[number];

export interface SiteConfig {
  subdomain: string;
  domainName: string;
  hostedZoneId: string;
  certificateArn: string;
  account: string;
  region: string;
}

/** Reads the values that live only in `.env`. Errors name variables, and never print values. */
export function readConfig(env: Record<string, string | undefined>): SiteConfig {
  const missing = REQUIRED_VARIABLES.filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing in infra/.env: ${missing.join(', ')}`);
  }
  const value = (name: Variable) => env[name] as string;

  if (value('CERTIFICATE_ARN').split(':')[3] !== CERTIFICATE_REGION) {
    throw new Error(`CERTIFICATE_ARN must be a certificate in ${CERTIFICATE_REGION}.`);
  }
  return {
    subdomain: value('SUBDOMAIN'),
    domainName: value('DOMAIN_NAME'),
    hostedZoneId: value('HOSTED_ZONE_ID'),
    certificateArn: value('CERTIFICATE_ARN'),
    account: value('AWS_ACCOUNT_ID'),
    region: value('AWS_REGION'),
  };
}
