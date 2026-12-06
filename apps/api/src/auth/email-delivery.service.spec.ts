import { EmailDeliveryService } from './email-delivery.service';

describe('EmailDeliveryService (Resend HTTPS transport)', () => {
  const originalEnv = { ...process.env };
  const originalFetch = global.fetch;

  afterEach(() => {
    process.env = { ...originalEnv };
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('reports unconfigured when required Resend env vars are missing', async () => {
    delete process.env.EMAIL_PROVIDER_ENABLED;
    delete process.env.RESEND_API_KEY;
    delete process.env.EMAIL_FROM;

    const svc = new EmailDeliveryService();
    expect(svc.isConfigured()).toBe(false);

    const res = await svc.sendVerificationEmail('user@example.com', 'raw-tok');
    expect(res).toEqual({ configured: false, delivered: false });
  });

  it('sends localized verification email via Resend HTTPS API when configured (mocked fetch)', async () => {
    process.env.EMAIL_PROVIDER_ENABLED = 'true';
    process.env.RESEND_API_KEY = 're_test_mock_key';
    process.env.EMAIL_FROM = 'Eurogrip Udaan <onboarding@resend.dev>';
    process.env.PUBLIC_BASE_URL = 'https://eurogrip-udaan-pl38.vercel.app';

    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
    });
    global.fetch = fetchMock as unknown as typeof fetch;

    const svc = new EmailDeliveryService();
    expect(svc.isConfigured()).toBe(true);

    const res = await svc.sendVerificationEmail(
      'mech@example.com',
      'tok123',
      'hi',
    );
    expect(res).toEqual({ configured: true, delivered: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    const body = JSON.parse(init.body as string);
    expect(body.to).toEqual(['mech@example.com']);
    expect(body.subject).toContain('युरोग्रिप उड़ान');
    expect(body.html).toContain(
      'https://eurogrip-udaan-pl38.vercel.app/verify-email?token=tok123',
    );
  });

  it('handles Resend API delivery failures honestly without throwing', async () => {
    process.env.EMAIL_PROVIDER_ENABLED = 'true';
    process.env.RESEND_API_KEY = 're_test_mock_key';
    process.env.EMAIL_FROM = 'Eurogrip Udaan <onboarding@resend.dev>';
    process.env.PUBLIC_BASE_URL = 'https://eurogrip-udaan-pl38.vercel.app';

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 422,
    }) as unknown as typeof fetch;

    const svc = new EmailDeliveryService();
    const res = await svc.sendPasswordResetEmail('u@example.com', 'reset-tok');
    expect(res).toEqual({
      configured: true,
      delivered: false,
      errorCode: 'HTTP_422',
    });
  });
});
