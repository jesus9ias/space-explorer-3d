import { Duration } from 'aws-cdk-lib';

export const DEFAULT_ROOT_OBJECT = 'index.html';
export const NOT_FOUND_PAGE = '/index.html';
export const NOT_FOUND_STATUS = 404;
export const NOT_FOUND_TTL = Duration.minutes(1);

/** S3 answers 403 for a missing object, because CloudFront may not list the bucket. */
export const MISSING_OBJECT_STATUSES = [403, 404] as const;

export const HSTS_MAX_AGE = Duration.days(365);

/** Old versions of a file stay this long, to go back to by hand. */
export const OLD_VERSION_DAYS = Duration.days(30);

/**
 * The game loads only its own files: bundled scripts and styles, a module worker for the terrain,
 * and sounds it fetches. `__tests__/csp.test.ts` plays the build under this policy.
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "form-action 'none'",
].join('; ');
