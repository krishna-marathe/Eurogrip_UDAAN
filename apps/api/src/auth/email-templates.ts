export type EmailTemplateKind = 'verification' | 'reset' | 'invitation';
export type SupportedLocale = 'en' | 'hi' | 'mr';

interface TemplateCopy {
  subject: string;
  heading: string;
  intro: string;
  ctaLabel: string;
  expiryNote: string;
  ignoreNote: string;
  footer: string;
}

const COPY: Record<EmailTemplateKind, Record<SupportedLocale, TemplateCopy>> = {
  verification: {
    en: {
      subject: 'Verify your Eurogrip Udaan account',
      heading: 'Verify your email address',
      intro:
        'Thank you for registering with Eurogrip Udaan. Use the button below to verify your email address.',
      ctaLabel: 'Verify Email',
      expiryNote: 'This single-use link expires in 24 hours.',
      ignoreNote:
        'If you did not create an account, you can safely ignore this email.',
      footer:
        'Independent student-developed prototype for the Eurogrip × Unstop case study. Not an official Eurogrip service.',
    },
    hi: {
      subject: 'अपना युरोग्रिप उड़ान खाता सत्यापित करें',
      heading: 'अपना ईमेल पता सत्यापित करें',
      intro:
        'युरोग्रिप उड़ान में पंजीकरण करने के लिए धन्यवाद। अपना ईमेल सत्यापित करने के लिए नीचे दिए गए बटन पर क्लिक करें।',
      ctaLabel: 'ईमेल सत्यापित करें',
      expiryNote: 'यह एकल-उपयोग लिंक 24 घंटे में समाप्त हो जाएगा।',
      ignoreNote:
        'यदि आपने यह खाता नहीं बनाया है, तो कृपया इस ईमेल को अनदेखा करें।',
      footer:
        'युरोग्रिप × अनस्टॉप केस स्टडी के लिए स्वतंत्र छात्र-विकसित प्रोटोटाइप। यह आधिकारिक युरोग्रिप सेवा नहीं है।',
    },
    mr: {
      subject: 'तुमचे युरोग्रिप उडाण खाते पडताळा',
      heading: 'तुमचा ईमेल पत्ता पडताळा',
      intro:
        'युरोग्रिप उडाणवर नोंदणी केल्याबद्दल धन्यवाद. तुमचा ईमेल पडताळण्यासाठी खालील बटणावर क्लिक करा.',
      ctaLabel: 'ईमेल पडताळा',
      expiryNote: 'ही एकल-वापर लिंक 24 तासांत कालबाह्य होईल.',
      ignoreNote:
        'जर तुम्ही हे खाते तयार केले नसेल, तर कृपया या ईमेलकडे दुर्लक्ष करा.',
      footer:
        'युरोग्रिप × अनस्टॉप केस स्टडीसाठी स्वतंत्र विद्यार्थी-विकसित प्रोटोटाइप. ही अधिकृत युरोग्रिप सेवा नाही.',
    },
  },
  reset: {
    en: {
      subject: 'Reset your Eurogrip Udaan password',
      heading: 'Password reset request',
      intro:
        'We received a request to reset the password for your Eurogrip Udaan account.',
      ctaLabel: 'Reset Password',
      expiryNote:
        'This single-use link expires in 1 hour. Completing a reset signs out all active sessions.',
      ignoreNote:
        'If you did not request a password reset, no changes have been made to your account.',
      footer:
        'Independent student-developed prototype for the Eurogrip × Unstop case study. Not an official Eurogrip service.',
    },
    hi: {
      subject: 'अपना युरोग्रिप उड़ान पासवर्ड रीसेट करें',
      heading: 'पासवर्ड रीसेट अनुरोध',
      intro:
        'हमें आपके युरोग्रिप उड़ान खाते का पासवर्ड रीसेट करने का अनुरोध प्राप्त हुआ है।',
      ctaLabel: 'पासवर्ड रीसेट करें',
      expiryNote:
        'यह एकल-उपयोग लिंक 1 घंटे में समाप्त हो जाएगा। पासवर्ड बदलने पर सभी सक्रिय सत्र लॉग आउट हो जाएंगे।',
      ignoreNote:
        'यदि आपने पासवर्ड रीसेट का अनुरोध नहीं किया है, तो आपके खाते में कोई बदलाव नहीं किया गया है।',
      footer:
        'युरोग्रिप × अनस्टॉप केस स्टडी के लिए स्वतंत्र छात्र-विकसित प्रोटोटाइप। यह आधिकारिक युरोग्रिप सेवा नहीं है।',
    },
    mr: {
      subject: 'तुमचा युरोग्रिप उडाण पासवर्ड रीसेट करा',
      heading: 'पासवर्ड रीसेट विनंती',
      intro:
        'आम्हाला तुमच्या युरोग्रिप उडाण खात्याचा पासवर्ड रीसेट करण्याची विनंती प्राप्त झाली आहे.',
      ctaLabel: 'पासवर्ड रीसेट करा',
      expiryNote:
        'ही एकल-वापर लिंक 1 तासात कालबाह्य होईल. पासवर्ड बदलल्यावर सर्व सक्रिय सत्रे बंद होतील.',
      ignoreNote:
        'जर तुम्ही पासवर्ड रीसेटची विनंती केली नसेल, तर तुमच्या खात्यात कोणताही बदल केलेला नाही.',
      footer:
        'युरोग्रिप × अनस्टॉप केस स्टडीसाठी स्वतंत्र विद्यार्थी-विकसित प्रोटोटाइप. ही अधिकृत युरोग्रिप सेवा नाही.',
    },
  },
  invitation: {
    en: {
      subject: 'You are invited to Eurogrip Udaan',
      heading: 'Accept your stakeholder invitation',
      intro:
        'An authorized administrator has invited you to activate your individual Eurogrip Udaan account and set your own password.',
      ctaLabel: 'Activate Account',
      expiryNote: 'This single-use invitation expires in 72 hours.',
      ignoreNote:
        'If you were not expecting this invitation, you can safely ignore this message.',
      footer:
        'Independent student-developed prototype for the Eurogrip × Unstop case study. Not an official Eurogrip service.',
    },
    hi: {
      subject: 'आपको युरोग्रिप उड़ान में आमंत्रित किया गया है',
      heading: 'अपना हितधारक निमंत्रण स्वीकार करें',
      intro:
        'एक अधिकृत प्रशासक ने आपको अपना व्यक्तिगत युरोग्रिप उड़ान खाता सक्रिय करने और स्वयं का पासवर्ड सेट करने के लिए आमंत्रित किया है।',
      ctaLabel: 'खाता सक्रिय करें',
      expiryNote: 'यह एकल-उपयोग निमंत्रण 72 घंटों में समाप्त हो जाएगा।',
      ignoreNote:
        'यदि आप इस निमंत्रण की अपेक्षा नहीं कर रहे थे, तो आप इस संदेश को अनदेखा कर सकते हैं।',
      footer:
        'युरोग्रिप × अनस्टॉप केस स्टडी के लिए स्वतंत्र छात्र-विकसित प्रोटोटाइप। यह आधिकारिक युरोग्रिप सेवा नहीं है।',
    },
    mr: {
      subject: 'तुम्हाला युरोग्रिप उडाणमध्ये आमंत्रित केले आहे',
      heading: 'तुमचे भागधारक निमंत्रण स्वीकारा',
      intro:
        'एका प्राधिकृत प्रशासकाने तुम्हाला तुमचे वैयक्तिक युरोग्रिप उडाण खाते सक्रिय करण्यासाठी आणि तुमचा स्वतःचा पासवर्ड सेट करण्यासाठी आमंत्रित केले आहे.',
      ctaLabel: 'खाते सक्रिय करा',
      expiryNote: 'हे एकल-वापर निमंत्रण 72 तासांत कालबाह्य होईल.',
      ignoreNote:
        'जर तुम्ही या निमंत्रणाची अपेक्षा करत नसाल, तर तुम्ही या संदेशाकडे दुर्लक्ष करू शकता.',
      footer:
        'युरोग्रिप × अनस्टॉप केस स्टडीसाठी स्वतंत्र विद्यार्थी-विकसित प्रोटोटाइप. ही अधिकृत युरोग्रिप सेवा नाही.',
    },
  },
};

export function renderAuthEmail(
  kind: EmailTemplateKind,
  locale: string,
  actionUrl: string,
): { subject: string; html: string; text: string } {
  const lang: SupportedLocale =
    locale === 'hi' || locale === 'mr' ? locale : 'en';
  const c = COPY[kind][lang];

  const html = `<!doctype html>
<html lang="${lang}">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2937;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:10px;border:1px solid #e5e7eb;overflow:hidden;">
    <tr>
      <td style="padding:20px 24px;background:#1f2937;color:#ffffff;font-weight:700;font-size:18px;">
        <span style="display:inline-block;width:10px;height:10px;background:#f97316;border-radius:2px;margin-right:8px;"></span>
        Eurogrip Udaan
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <h1 style="margin:0 0 12px;font-size:20px;color:#1f2937;">${c.heading}</h1>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#374151;">${c.intro}</p>
        <p style="margin:0 0 20px;">
          <a href="${actionUrl}" style="display:inline-block;padding:12px 22px;background:#ea580c;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;border-radius:6px;">${c.ctaLabel}</a>
        </p>
        <p style="margin:0 0 8px;font-size:12px;color:#4b5563;">${c.expiryNote}</p>
        <p style="margin:0;font-size:12px;color:#6b7280;">${c.ignoreNote}</p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background:#f9fafb;border-top:1px solid #e5e7eb;font-size:11px;color:#6b7280;">
        ${c.footer}
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = `${c.heading}\n\n${c.intro}\n\n${c.ctaLabel}: ${actionUrl}\n\n${c.expiryNote}\n${c.ignoreNote}\n\n${c.footer}`;
  return { subject: c.subject, html, text };
}
