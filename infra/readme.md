# infra

The game's hosting as code, with AWS CDK (`spec.md`, D-15). You deploy it from your own machine, and nothing else does. Claude neither reads `.env` nor deploys.

## What it creates

- A private, versioned S3 bucket. Old versions expire after 30 days.
- A CloudFront distribution on your subdomain, with HTTPS, origin access control, security headers and a CSP.
- A and AAAA records for the subdomain.

The hosted zone and the wildcard certificate must already exist. The stack refers to them and creates neither. The certificate must be in `us-east-1`.

## Deploy the infrastructure

Run these from `infra/`. First create `.env` from the example and fill it in:

```bash
cp .env.example .env
```

Once per account and region, if CDK has never been used there:

```bash
npm run bootstrap
```

Review the changes, then deploy:

```bash
npm run diff
```

```bash
npm run deploy
```

The stack prints `BucketName`, `DistributionId` and `SiteUrl`.

## Publish the frontend

GitHub Actions does this on every new commit on `main` in the remote, by merge or push, once `npm run ci` passes (D-33). See `.github/workflows/deploy-frontend.yml`.

A workflow cannot read your `.env`, so add these as secrets of the GitHub repository:

| Secret                  | Value                               |
| ----------------------- | ----------------------------------- |
| `AWS_ACCESS_KEY_ID`     | Key of a user that can publish      |
| `AWS_SECRET_ACCESS_KEY` | Its secret                          |
| `AWS_REGION`            | The region of the stack             |
| `BUCKET_NAME`           | The stack's `BucketName` output     |
| `DISTRIBUTION_ID`       | The stack's `DistributionId` output |

Give that user only what publishing needs: `s3:ListBucket` on the bucket, `s3:PutObject` and `s3:DeleteObject` on its objects, and `cloudfront:CreateInvalidation` on the distribution.

Deploy the stack and add the secrets before the first push to `main`. Until then, that workflow fails at the upload step.

## Remove it

```bash
npm run destroy
```

The bucket stays after this, by design. Delete it by hand if you want it gone.

## Tests

`npm test -w infra` runs from the repository root as part of `npm run ci`. It uses made-up values, and reads no `.env` and reaches no AWS account. The CSP test plays the frontend build in a browser, so that build must exist.
