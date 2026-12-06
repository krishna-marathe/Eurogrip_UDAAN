import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { phase10Translations } from './phase10Resources';

const STORAGE_KEY = 'udaan_lang';
const savedLang =
  typeof window !== 'undefined'
    ? window.localStorage.getItem(STORAGE_KEY) || 'en'
    : 'en';

const resources = {
  en: {
    translation: {
      appName: 'Eurogrip Udaan',
      prototypeBadge:
        'Independent student-developed competition prototype with synthetic data (not an official Eurogrip service)',
      signIn: 'Sign In',
      signOut: 'Sign Out',
      username: 'Username',
      password: 'Password',
      nav: {
        ...phase10Translations.en.nav,
        home: 'Home',
        passport: 'Passport',
        tools: 'Equipment',
        support: 'Support',
        refer: 'Refer',
        growth: 'Growth',
        profile: 'Profile',
        learning: 'Learning',
        tyreHealth: 'Tyre Health',
        help: 'Help',
      },
      common: {
        loading: 'Loading...',
        offlineBanner: 'You are offline. Financial approvals, referrals, and purchase verification require connectivity.',
        onlineBanner: 'Connected',
        saveDraftOffline: 'Save Draft Offline',
        draftSaved: 'Draft saved locally on this device',
        syncPending: 'Sync Pending Drafts',
        synced: 'Submitted to server',
        noRecords: 'No records found yet.',
      },
      landing: {
        title: 'Mechanic Growth & Advocacy Ecosystem',
        subtitle:
          'A business-development partnership built on Growth Passports, Needs-to-Value tool support, and dealer-led advocacy—without sales quotas.',
        ctaLogin: 'Get Started',
        tagline: 'Mechanic ki tarakki, Eurogrip par bharosa.',
      },
      footerDisclosure: phase10Translations.en.footerDisclosure,
      auth: phase10Translations.en.auth,
      onboarding: phase10Translations.en.onboarding,
      account: phase10Translations.en.account,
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
        recognition: 'Professional Recognition',
        identityCard: 'Printable Identity Card',
        disclaimer:
          'Growth Record only (independent of tyre sales). Participation does not represent official Eurogrip certification.',
      },
      benefits: {
        catalogTitle: 'Functional Support Catalog',
        recommended: 'Recommended for Your Workshop',
        requestSupport: 'Request Support',
        myRequests: 'My Support Requests',
        awaitingProcurement: 'Approved · Awaiting Procurement',
        demoValue: 'Planning Value',
      },
      learning: {
        title: 'Learning & Competency Center',
        subtitle: 'Complete modules and knowledge checks. Practical competency is assessed by an authorized field assessor.',
        startLesson: 'Mark Lesson Complete',
        submitQuiz: 'Submit Knowledge Check',
        passed: 'Passed',
        needsRetry: 'Review & Retry',
      },
      tyreHealth: {
        title: 'Tyre Health Observations',
        subtitle: 'Brand-neutral observation log. Unchecked items are never treated as safe. Does not auto-generate referrals.',
        recordCheck: 'Save Observation',
        printSummary: 'Print Summary',
      },
      supportCenter: {
        title: 'Mechanic Assist & Support',
        kbTitle: 'Search Knowledge Base',
        ticketsTitle: 'Support Tickets',
        newTicket: 'Raise Support Ticket',
        notificationsTitle: 'Notifications',
      },
    },
  },
  hi: {
    translation: {
      appName: 'यूरोग्रिप उड़ान',
      prototypeBadge:
        'सिंथेटिक डेटा के साथ स्वतंत्र छात्र प्रतियोगिता प्रोटोटाइप (आधिकारिक युरोग्रिप सेवा नहीं)',
      signIn: 'लॉग इन करें',
      signOut: 'लॉग आउट',
      username: 'उपयोगकर्ता नाम',
      password: 'पासवर्ड',
      nav: {
        ...phase10Translations.hi.nav,
        home: 'होम',
        passport: 'पासपोर्ट',
        tools: 'उपकरण',
        support: 'सहायता',
        refer: 'रेफर',
        growth: 'प्रगति',
        profile: 'प्रोफ़ाइल',
        learning: 'सीखें',
        tyreHealth: 'टायर जांच',
        help: 'मदद',
      },
      common: {
        loading: 'लोड हो रहा है...',
        offlineBanner: 'आप ऑफ़लाइन हैं। वित्तीय स्वीकृति, रेफरल और खरीद सत्यापन के लिए इंटरनेट आवश्यक है।',
        onlineBanner: 'ऑनलाइन',
        saveDraftOffline: 'ऑफ़लाइन ड्राफ्ट सहेजें',
        draftSaved: 'ड्राफ्ट इस डिवाइस पर सहेजा गया',
        syncPending: 'लंबित ड्राफ्ट सिंक करें',
        synced: 'सर्वर पर सहेजा गया',
        noRecords: 'अभी कोई रिकॉर्ड नहीं मिला।',
      },
      landing: {
        title: 'मैकेनिक विकास और सहभागिता तंत्र',
        subtitle:
          'ग्रोथ पासपोर्ट, आवश्यकता-आधारित उपकरण सहायता और डीलर नेटवर्क पर आधारित साझेदारी।',
        ctaLogin: 'शुरू करें',
        tagline: 'मैकेनिक की तरक्की, युरोग्रिप पर भरोसा।',
      },
      footerDisclosure: phase10Translations.hi.footerDisclosure,
      auth: phase10Translations.hi.auth,
      onboarding: phase10Translations.hi.onboarding,
      account: phase10Translations.hi.account,
      passport: {
        title: 'ग्रोथ पासपोर्ट',
        influenceId: 'स्थायी इन्फ्लुएंस आईडी',
        pendingId: 'सत्यापन लंबित',
        stocking: 'स्टॉकिंग स्थिति',
        category: 'वर्कशॉप श्रेणी',
        dealerHub: 'नियुक्त डीलर हब',
        capabilities: 'वर्कशॉप सेवाएं',
        existingEquipment: 'मौजूदा उपकरण',
        requiredEquipment: 'आवश्यक उपकरण',
        assessments: 'आवश्यकता मूल्यांकन इतिहास',
        milestones: 'विकास उपलब्धियाँ',
        recordNeeds: 'आवश्यकता दर्ज करें',
        recognition: 'व्यावसायिक पहचान',
        identityCard: 'प्रिंट करने योग्य पहचान पत्र',
        disclaimer:
          'केवल ग्रोथ रिकॉर्ड (टायर बिक्री से स्वतंत्र)। यह आधिकारिक युरोग्रिप प्रमाणन नहीं है।',
      },
      benefits: {
        catalogTitle: 'उपकरण सहायता कैटलॉग',
        recommended: 'आपकी वर्कशॉप के लिए अनुशंसित',
        requestSupport: 'सहायता अनुरोध करें',
        myRequests: 'मेरे सहायता अनुरोध',
        awaitingProcurement: 'स्वीकृत · खरीद प्रतीक्षारत',
        demoValue: 'योजना मूल्य',
      },
      learning: {
        title: 'शिक्षण और दक्षता केंद्र',
        subtitle: 'मॉड्यूल और ज्ञान जांच पूरी करें। व्यावहारिक दक्षता का मूल्यांकन अधिकृत फील्ड प्रतिनिधि द्वारा किया जाता है।',
        startLesson: 'पाठ पूर्ण चिह्नित करें',
        submitQuiz: 'ज्ञान जांच सबमिट करें',
        passed: 'उत्तीर्ण',
        needsRetry: 'पुनः प्रयास करें',
      },
      tyreHealth: {
        title: 'टायर स्वास्थ्य अवलोकन',
        subtitle: 'निष्पक्ष अवलोकन लॉग। बिना जांचे बिंदुओं को सुरक्षित नहीं माना जाता।',
        recordCheck: 'अवलोकन सहेजें',
        printSummary: 'सारांश प्रिंट करें',
      },
      supportCenter: {
        title: 'मैकेनिक सहायता केंद्र',
        kbTitle: 'ज्ञान भंडार खोजें',
        ticketsTitle: 'सहायता टिकट',
        newTicket: 'नया सहायता टिकट बनाएं',
        notificationsTitle: 'सूचनाएं',
      },
    },
  },
  mr: {
    translation: {
      appName: 'युरोग्रिप उडाण',
      prototypeBadge:
        'सिंथेटिक डेटासह स्वतंत्र विद्यार्थी स्पर्धा प्रोटोटाइप (अधिकृत युरोग्रिप सेवा नाही)',
      signIn: 'लॉग इन करा',
      signOut: 'लॉग आउट',
      username: 'वापरकर्ता नाव',
      password: 'पासवर्ड',
      nav: {
        ...phase10Translations.mr.nav,
        home: 'होम',
        passport: 'पासपोर्ट',
        tools: 'साधने',
        support: 'मदत',
        refer: 'रेफर',
        growth: 'प्रगती',
        profile: 'प्रोफाइल',
        learning: 'शिक्षण',
        tyreHealth: 'टायर तपासणी',
        help: 'मदत',
      },
      common: {
        loading: 'लोड होत आहे...',
        offlineBanner: 'तुम्ही ऑफलाइन आहात. आर्थिक मंजुरी, रेफरल आणि खरेदी पडताळणीसाठी इंटरनेट आवश्यक आहे.',
        onlineBanner: 'ऑनलाइन',
        saveDraftOffline: 'ऑफलाइन मसुदा जतन करा',
        draftSaved: 'मसुदा या डिव्हाइसवर जतन झाला',
        syncPending: 'प्रलंबित मसुदे सिंक करा',
        synced: 'सर्व्हरवर जतन झाले',
        noRecords: 'अद्याप कोणतीही नोंद नाही.',
      },
      landing: {
        title: 'मेकॅनिक वाढ आणि सहकार्य प्रणाली',
        subtitle:
          'ग्रोथ पासपोर्ट, गरजेनुसार साधने आणि डीलर नेटवर्कवर आधारित व्यवसाय विकास भागीदारी.',
        ctaLogin: 'सुरू करा',
        tagline: 'मेकॅनिकची प्रगती, युरोग्रिपवर विश्वास.',
      },
      footerDisclosure: phase10Translations.mr.footerDisclosure,
      auth: phase10Translations.mr.auth,
      onboarding: phase10Translations.mr.onboarding,
      account: phase10Translations.mr.account,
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
        recognition: 'व्यावसायिक ओळख',
        identityCard: 'प्रिंट करण्यायोग्य ओळखपत्र',
        disclaimer:
          'केवळ ग्रोथ रेकॉर्ड (टायर विक्रीपासून स्वतंत्र). हे अधिकृत युरोग्रिप प्रमाणपत्र नाही.',
      },
      benefits: {
        catalogTitle: 'साधने सहाय्य कॅटलॉग',
        recommended: 'तुमच्या वर्कशॉपसाठी शिफारस केलेले',
        requestSupport: 'सहाय्याची विनंती करा',
        myRequests: 'माझ्या सहाय्य विनंत्या',
        awaitingProcurement: 'मंजूर · खरेदीच्या प्रतीक्षेत',
        demoValue: 'नियोजन मूल्य',
      },
      learning: {
        title: 'शिक्षण आणि कौशल्य केंद्र',
        subtitle: 'मॉड्यूल आणि ज्ञान चाचणी पूर्ण करा. प्रात्यक्षिक कौशल्य अधिकृत फील्ड प्रतिनिधी तपासतात.',
        startLesson: 'धडा पूर्ण करा',
        submitQuiz: 'चाचणी सबमिट करा',
        passed: 'उत्तीर्ण',
        needsRetry: 'पुन्हा प्रयत्न करा',
      },
      tyreHealth: {
        title: 'टायर आरोग्य निरीक्षण',
        subtitle: 'तटस्थ निरीक्षण नोंद. न तपासलेले भाग सुरक्षित मानले जात नाहीत.',
        recordCheck: 'निरीक्षण जतन करा',
        printSummary: 'सारांश प्रिंट करा',
      },
      supportCenter: {
        title: 'मेकॅनिक मदत केंद्र',
        kbTitle: 'माहिती भांडार शोधा',
        ticketsTitle: 'सहाय्य तिकीट',
        newTicket: 'नवीन सहाय्य तिकीट नोंदवा',
        notificationsTitle: 'सूचना',
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: savedLang,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

i18n.on('languageChanged', (lng) => {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, lng);
  }
});

export default i18n;
