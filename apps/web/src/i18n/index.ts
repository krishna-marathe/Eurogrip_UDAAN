import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      appName: 'Eurogrip Udaan',
      prototypeBadge: 'Student Competition Prototype — Synthetic Demo Data Only',
      signIn: 'Sign In',
      signOut: 'Sign Out',
      username: 'Username',
      password: 'Password',
      nav: {
        home: 'Home',
        tools: 'Tools',
        refer: 'Refer',
        growth: 'Growth',
        help: 'Help',
      },
      landing: {
        title: 'Mechanic Growth & Advocacy Ecosystem',
        subtitle:
          'A business-development partnership built on Growth Passports, Needs-to-Value tool support, and dealer-led advocacy—without sales quotas.',
        ctaLogin: 'Open Demo Portal',
      },
    },
  },
  hi: {
    translation: {
      appName: 'यूरोग्रिप उड़ान',
      prototypeBadge: 'छात्र प्रतियोगिता प्रोटोटाइप — केवल सिंथेटिक डेमो डेटा',
      signIn: 'लॉग इन करें',
      signOut: 'लॉग आउट',
      username: 'उपयोगकर्ता नाम',
      password: 'पासवर्ड',
      nav: {
        home: 'होम',
        tools: 'उपकरण',
        refer: 'रेफर',
        growth: 'प्रगति',
        help: 'सहायता',
      },
      landing: {
        title: 'मैकेनिक विकास और सहभागिता तंत्र',
        subtitle:
          'ग्रोथ पासपोर्ट, आवश्यकता-आधारित उपकरण सहायता और डीलर नेटवर्क पर आधारित साझेदारी।',
        ctaLogin: 'डेमो पोर्टल खोलें',
      },
    },
  },
  mr: {
    translation: {
      appName: 'युरोग्रिप उड्डाण',
      prototypeBadge: 'विद्यार्थी स्पर्धा प्रोटोटाइप — केवळ सिंथेटिक डेमो डेटा',
      signIn: 'साइन इन करा',
      signOut: 'साइन आउट',
      username: 'वापरकर्ता नाव',
      password: 'पासवर्ड',
      nav: {
        home: 'मुख्यपृष्ठ',
        tools: 'साधने',
        refer: 'संदर्भ',
        growth: 'प्रगती',
        help: 'मदत',
      },
      landing: {
        title: 'मेकॅनिक वाढ आणि सहकार्य प्रणाली',
        subtitle:
          'ग्रोथ पासपोर्ट, गरजेनुसार साधने आणि डीलर नेटवर्कवर आधारित व्यवसाय विकास भागीदारी.',
        ctaLogin: 'डेमो पोर्टल उघडा',
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;
