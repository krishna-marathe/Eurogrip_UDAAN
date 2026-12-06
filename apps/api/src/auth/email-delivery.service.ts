import { Injectable } from '@nestjs/common';

export interface EmailDeliveryResult {
  configured: boolean;
  delivered: boolean;
}

/**
 * Email delivery abstraction for verification and password recovery.
 * Never simulates email delivery and never prints raw tokens to logs or API responses.
 */
@Injectable()
export class EmailDeliveryService {
  // Test-only in-memory capture when NODE_ENV=test and TEST_CAPTURE_AUTH_TOKENS=true
  private readonly testCapturedTokens = new Map<
    string,
    { type: 'verification' | 'reset'; token: string }
  >();

  isConfigured(): boolean {
    return (
      process.env.EMAIL_PROVIDER_ENABLED === 'true' &&
      Boolean(process.env.SMTP_HOST?.trim())
    );
  }

  async sendVerificationEmail(
    toEmail: string,
    rawToken: string,
  ): Promise<EmailDeliveryResult> {
    if (
      process.env.NODE_ENV === 'test' &&
      process.env.TEST_CAPTURE_AUTH_TOKENS === 'true'
    ) {
      this.testCapturedTokens.set(toEmail.toLowerCase(), {
        type: 'verification',
        token: rawToken,
      });
    }
    if (!this.isConfigured()) {
      return { configured: false, delivered: false };
    }
    // External SMTP / provider integration hook when authorized
    return { configured: true, delivered: false };
  }

  async sendPasswordResetEmail(
    toEmail: string,
    rawToken: string,
  ): Promise<EmailDeliveryResult> {
    if (
      process.env.NODE_ENV === 'test' &&
      process.env.TEST_CAPTURE_AUTH_TOKENS === 'true'
    ) {
      this.testCapturedTokens.set(toEmail.toLowerCase(), {
        type: 'reset',
        token: rawToken,
      });
    }
    if (!this.isConfigured()) {
      return { configured: false, delivered: false };
    }
    // External SMTP / provider integration hook when authorized
    return { configured: true, delivered: false };
  }

  consumeTestToken(
    email: string,
  ): { type: 'verification' | 'reset'; token: string } | undefined {
    if (
      process.env.NODE_ENV !== 'test' ||
      process.env.TEST_CAPTURE_AUTH_TOKENS !== 'true'
    ) {
      return undefined;
    }
    const key = email.toLowerCase();
    const entry = this.testCapturedTokens.get(key);
    if (entry) {
      this.testCapturedTokens.delete(key);
    }
    return entry;
  }
}
