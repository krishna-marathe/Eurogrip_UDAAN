import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { EmailTemplateKind, renderAuthEmail } from './email-templates';

export interface EmailDeliveryResult {
  configured: boolean;
  delivered: boolean;
  errorCode?: string;
}

/**
 * HTTPS-based transactional email delivery using Resend API (https://api.resend.com/emails).
 * Compatible with Vercel serverless without SMTP socket management.
 * Never simulates email delivery and never prints raw tokens or API keys to logs/responses.
 */
@Injectable()
export class EmailDeliveryService implements OnModuleInit {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private readonly testCapturedTokens = new Map<
    string,
    { type: EmailTemplateKind; token: string }
  >();

  onModuleInit(): void {
    if (
      process.env.NODE_ENV === 'production' &&
      process.env.TEST_CAPTURE_AUTH_TOKENS === 'true'
    ) {
      throw new Error(
        'FATAL: TEST_CAPTURE_AUTH_TOKENS=true is forbidden when NODE_ENV=production',
      );
    }
  }

  isConfigured(): boolean {
    if (process.env.EMAIL_PROVIDER_ENABLED !== 'true') {
      return false;
    }
    const apiKey = process.env.RESEND_API_KEY?.trim() || '';
    const from = process.env.EMAIL_FROM?.trim() || '';
    const baseUrl = process.env.PUBLIC_BASE_URL?.trim() || '';
    if (!apiKey || !from) {
      return false;
    }
    try {
      const parsed = new URL(baseUrl);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  private buildActionUrl(kind: EmailTemplateKind, rawToken: string): string {
    const base = (
      process.env.PUBLIC_BASE_URL?.trim() || 'http://localhost:5173'
    ).replace(/\/+$/, '');
    const encoded = encodeURIComponent(rawToken);
    if (kind === 'verification') return `${base}/verify-email?token=${encoded}`;
    if (kind === 'reset') return `${base}/reset-password?token=${encoded}`;
    return `${base}/invite/accept?token=${encoded}`;
  }

  private async dispatchEmail(
    kind: EmailTemplateKind,
    toEmail: string,
    rawToken: string,
    locale = 'en',
  ): Promise<EmailDeliveryResult> {
    if (
      process.env.NODE_ENV === 'test' &&
      process.env.TEST_CAPTURE_AUTH_TOKENS === 'true'
    ) {
      this.testCapturedTokens.set(toEmail.toLowerCase(), {
        type: kind,
        token: rawToken,
      });
    }

    if (!this.isConfigured()) {
      return { configured: false, delivered: false };
    }

    const apiKey = process.env.RESEND_API_KEY!.trim();
    const from = process.env.EMAIL_FROM!.trim();
    const actionUrl = this.buildActionUrl(kind, rawToken);
    const rendered = renderAuthEmail(kind, locale, actionUrl);

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [toEmail],
          subject: rendered.subject,
          html: rendered.html,
          text: rendered.text,
        }),
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) {
        this.logger.warn(
          `Resend API rejected ${kind} email with HTTP ${res.status}`,
        );
        return {
          configured: true,
          delivered: false,
          errorCode: `HTTP_${res.status}`,
        };
      }

      return { configured: true, delivered: true };
    } catch (err) {
      const code =
        err instanceof Error && err.name === 'TimeoutError'
          ? 'TIMEOUT'
          : 'NETWORK_ERROR';
      this.logger.warn(`Resend API ${kind} dispatch failed (${code})`);
      return { configured: true, delivered: false, errorCode: code };
    }
  }

  async sendVerificationEmail(
    toEmail: string,
    rawToken: string,
    locale = 'en',
  ): Promise<EmailDeliveryResult> {
    return this.dispatchEmail('verification', toEmail, rawToken, locale);
  }

  async sendPasswordResetEmail(
    toEmail: string,
    rawToken: string,
    locale = 'en',
  ): Promise<EmailDeliveryResult> {
    return this.dispatchEmail('reset', toEmail, rawToken, locale);
  }

  async sendInvitationEmail(
    toEmail: string,
    rawToken: string,
    locale = 'en',
  ): Promise<EmailDeliveryResult> {
    return this.dispatchEmail('invitation', toEmail, rawToken, locale);
  }

  consumeTestToken(
    email: string,
  ): { type: EmailTemplateKind; token: string } | undefined {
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
