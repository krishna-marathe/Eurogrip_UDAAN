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
        passport: 'Passport',
        tools: 'Equipment',
        refer: 'Refer',
        growth: 'Progress',
        help: 'Help',
      },
      landing: {
        title: 'Mechanic Growth & Advocacy Ecosystem',
        subtitle:
          'A business-development partnership built on Growth Passports, Needs-to-Value tool support, and dealer-led advocacy—without sales quotas.',
        ctaLogin: 'Open Demo Portal',
      },
      passport: {
        title: 'Growth Passport',
        influenceId: 'Permanent Influence ID',
        pendingId: 'Pending Verification',
        stocking: 'Stocking Status',
        category: 'Workshop Category',
        dealerHub: 'Assigned Dealer Hub',
        capabilities: 'Workshop Capabilities',
        existingEquipment: 'Existing Equipment',
        requiredEquipment: 'Equipment Requirements',
        assessments: 'Needs Assessment History',
        milestones: 'Development Milestones',
        recordNeeds: 'Describe Needs',
        disclaimer:
          'Growth Record only (independent of tyre sales). Participation does not represent official Eurogrip certification.',
      },
      benefits: {
        catalogTitle: 'Functional Support Catalog',
        recommended: 'Recommended for Your Workshop',
        requestSupport: 'Request Support',
        myRequests: 'My Support Requests',
        awaitingProcurement: 'Approved · Awaiting Procurement',
        demoValue: 'Planning Value (Demo)',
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
        passport: 'पासपोर्ट',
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
      passport: {
        title: 'ग्रोथ पासपोर्ट',
        influenceId: 'स्थायी इन्फ्लुएंस आईडी',
        pendingId: 'सत्यापन लंबित',
        stocking: 'स्टॉकिंग स्थिति',
        category: 'वर्कशॉप श्रेणी',
        dealerHub: 'संबद्ध डीलर हब',
        capabilities: 'वर्कशॉप सेवाएं',
        existingEquipment: 'मौजूदा उपकरण',
        requiredEquipment: 'आवश्यक उपकरण',
        assessments: 'आवश्यकता मूल्यांकन इतिहास',
        milestones: 'विकास चरण',
        recordNeeds: 'आवश्यकता दर्ज करें',
        disclaimer:
          'केवल ग्रोथ रिकॉर्ड (टायर बिक्री से स्वतंत्र)। यह आधिकारिक यूरोग्रिप प्रमाणन नहीं है।',
      },
      benefits: {
        catalogTitle: 'उपकरण सहायता कैटलॉग',
        recommended: 'आपके वर्कशॉप के लिए अनुशंसित',
        requestSupport: 'सहायता का अनुरोध करें',
        myRequests: 'मेरे सहायता अनुरोध',
        awaitingProcurement: 'स्वीकृत · खरीद की प्रतीक्षा में',
        demoValue: 'योजना मूल्य (डेमो)',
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
        passport: 'पासपोर्ट',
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
      passport: {
        title: 'ग्रोथ पासपोर्ट',
        influenceId: 'कायमस्वरूपी इन्फ्लुएन्स आयडी',
        pendingId: 'पडताळणी प्रलंबित',
        stocking: 'स्टॉकिंग स्थिती',
        category: 'वर्कशॉप श्रेणी',
        dealerHub: 'संलग्न डीलर हब',
        capabilities: 'वर्कशॉप सेवा',
        existingEquipment: 'सध्याची साधने',
        requiredEquipment: 'आवश्यक साधने',
        assessments: 'गरजा मूल्यांकन इतिहास',
        milestones: 'विकास टप्पे',
        recordNeeds: 'गरजा नोंदवा',
        disclaimer:
          'केवळ ग्रोथ रेकॉर्ड (टायर विक्रीपासून स्वतंत्र). हे अधिकृत युरोग्रिप प्रमाणपत्र नाही.',
      },
      benefits: {
        catalogTitle: 'साधने सहाय्य कॅटलॉग',
        recommended: 'तुमच्या वर्कशॉपसाठी शिफारस केलेले',
        requestSupport: 'सहाय्याची विनंती करा',
        myRequests: 'माझ्या सहाय्य विनंत्या',
        awaitingProcurement: 'मंजूर · खरेदीच्या प्रतीक्षेत',
        demoValue: 'नियोजन मूल्य (डेमो)',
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
