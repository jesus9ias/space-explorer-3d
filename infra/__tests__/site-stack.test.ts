import { App } from 'aws-cdk-lib';
import { Match, Template } from 'aws-cdk-lib/assertions';
import { beforeAll, describe, expect, it } from 'vitest';
import { CONTENT_SECURITY_POLICY } from '../lib/constants';
import { SiteStack } from '../lib/site-stack';

// Made-up values: these tests never read a .env file and never reach AWS.
const CERTIFICATE = 'arn:aws:acm:us-east-1:111111111111:certificate/made-up';

let template: Template;

beforeAll(() => {
  const stack = new SiteStack(new App(), 'Test', {
    subdomain: 'game',
    domainName: 'example.test',
    hostedZoneId: 'Z00000000000',
    certificateArn: CERTIFICATE,
    env: { account: '111111111111', region: 'us-east-1' },
  });
  template = Template.fromStack(stack);
});

describe('site stack: bucket', () => {
  it('is private and only takes encrypted connections', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
    template.hasResourceProperties('AWS::S3::BucketPolicy', {
      PolicyDocument: {
        Statement: Match.arrayWith([
          Match.objectLike({
            Effect: 'Deny',
            Condition: { Bool: { 'aws:SecureTransport': 'false' } },
          }),
        ]),
      },
    });
  });

  it('survives the stack being deleted', () => {
    template.hasResource('AWS::S3::Bucket', { DeletionPolicy: 'Retain' });
  });

  it('keeps old versions for a limited time, so that they do not pile up', () => {
    template.hasResourceProperties('AWS::S3::Bucket', {
      VersioningConfiguration: { Status: 'Enabled' },
      LifecycleConfiguration: {
        Rules: Match.arrayWith([
          Match.objectLike({ NoncurrentVersionExpiration: { NoncurrentDays: Match.anyValue() } }),
        ]),
      },
    });
  });
});

describe('site stack: distribution', () => {
  it('serves the subdomain with the existing certificate', () => {
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: {
        Aliases: ['game.example.test'],
        DefaultRootObject: 'index.html',
        ViewerCertificate: {
          AcmCertificateArn: CERTIFICATE,
          MinimumProtocolVersion: 'TLSv1.2_2021',
        },
      },
    });
  });

  it('reaches the bucket through origin access control, and redirects to HTTPS', () => {
    template.resourceCountIs('AWS::CloudFront::OriginAccessControl', 1);
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: {
        DefaultCacheBehavior: { ViewerProtocolPolicy: 'redirect-to-https', Compress: true },
      },
    });
  });

  it('answers a missing path with a 404 that still opens the game (D-35)', () => {
    const answer = (status: number) => ({
      ErrorCode: status,
      ResponseCode: 404,
      ResponsePagePath: '/index.html',
    });
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: {
        CustomErrorResponses: Match.arrayWith([
          Match.objectLike(answer(403)),
          Match.objectLike(answer(404)),
        ]),
      },
    });
  });
});

describe('site stack: security headers', () => {
  it('sends the CSP and the usual headers on every response', () => {
    template.hasResourceProperties('AWS::CloudFront::ResponseHeadersPolicy', {
      ResponseHeadersPolicyConfig: {
        SecurityHeadersConfig: {
          ContentSecurityPolicy: {
            ContentSecurityPolicy: CONTENT_SECURITY_POLICY,
            Override: true,
          },
          ContentTypeOptions: { Override: true },
          FrameOptions: { FrameOption: 'DENY', Override: true },
          ReferrerPolicy: { Override: true },
          StrictTransportSecurity: { Override: true },
        },
      },
    });
    template.hasResourceProperties('AWS::CloudFront::Distribution', {
      DistributionConfig: {
        DefaultCacheBehavior: { ResponseHeadersPolicyId: Match.anyValue() },
      },
    });
  });

  it('does not let a script or a style in from anywhere but the site', () => {
    expect(CONTENT_SECURITY_POLICY).toContain("default-src 'self'");
    expect(CONTENT_SECURITY_POLICY).toContain("object-src 'none'");
    expect(CONTENT_SECURITY_POLICY).not.toContain('unsafe-inline');
    expect(CONTENT_SECURITY_POLICY).not.toContain('unsafe-eval');
  });
});

describe('site stack: DNS', () => {
  it.each(['A', 'AAAA'])('points an %s record at the distribution', (type) => {
    template.hasResourceProperties('AWS::Route53::RecordSet', {
      Name: 'game.example.test.',
      Type: type,
      HostedZoneId: 'Z00000000000',
      AliasTarget: Match.objectLike({ DNSName: Match.anyValue() }),
    });
  });

  it('creates neither the hosted zone nor the certificate, which already exist', () => {
    template.resourceCountIs('AWS::Route53::HostedZone', 0);
    template.resourceCountIs('AWS::CertificateManager::Certificate', 0);
  });
});

describe('site stack: outputs', () => {
  it.each(['BucketName', 'DistributionId', 'SiteUrl'])('reports %s', (name) => {
    template.hasOutput(name, {});
  });
});
