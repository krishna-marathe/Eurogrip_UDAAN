import {
  KnowledgeSourceType,
  LearningDifficulty,
  PrismaClient,
  RecognitionAwardStatus,
  RecognitionTier,
  VerificationStatus,
} from '@prisma/client';
import { createHash } from 'crypto';

const LEARNING_MODULES = [
  {
    code: 'MOD-TYRE-TERMS',
    title: 'Basic Two-Wheeler Tyre Terminology (Demo)',
    titleHi: 'बुनियादी दोपहिया टायर शब्दावली (डेमो)',
    titleMr: 'मूलभूत दुचाकी टायर संज्ञा (डेमो)',
    description: 'Understand sidewall markings, tubeless vs tube-type construction, and load/speed ratings.',
    descriptionHi: 'साइडवॉल मार्किंग, ट्यूबलेस बनाम ट्यूब-टाइप और लोड/स्पीड रेटिंग को समझें।',
    descriptionMr: 'साइडवॉल मार्किंग, ट्यूबलेस विरुद्ध ट्यूब-प्रकार आणि लोड/स्पीड रेटिंग समजून घ्या.',
    difficulty: LearningDifficulty.FOUNDATIONAL,
    estimatedMinutes: 12,
    isRequiredFor: RecognitionTier.SKILLED,
    lessons: [
      {
        sortOrder: 1,
        title: 'Sidewall Size & Construction Basics',
        titleHi: 'साइडवॉल आकार और निर्माण की मूल बातें',
        titleMr: 'साइडवॉल आकार आणि रचनेची मूलतत्त्वे',
        content: 'Educational overview: Sidewall codes indicate section width, aspect ratio, and rim diameter (e.g., 90/100-10). Always verify against the vehicle owner manual.',
        contentHi: 'शैक्षिक अवलोकन: साइडवॉल कोड टायर की चौड़ाई, आस्पेक्ट रेशियो और रिम व्यास दर्शाते हैं। हमेशा वाहन मैनुअल से मिलान करें।',
        contentMr: 'शैक्षणिक माहिती: साइडवॉल कोड टायरची रुंदी, आस्पेक्ट रेशो आणि रिम व्यास दर्शवतात. नेहमी वाहन मॅन्युअल तपासा.',
      },
      {
        sortOrder: 2,
        title: 'Tubeless vs Tube-Type Identification',
        titleHi: 'ट्यूबलेस बनाम ट्यूब-टाइप पहचान',
        titleMr: 'ट्यूबलेस विरुद्ध ट्यूब-प्रकार ओळख',
        content: 'Tubeless tyres carry TL markings and require compatible rims and snap-in valves; tube-type tyres use TT markings and inner tubes.',
        contentHi: 'ट्यूबलेस टायर पर TL लिखा होता है और इनके लिए संगत रिम आवश्यक है; ट्यूब-टाइप पर TT अंकित होता है।',
        contentMr: 'ट्यूबलेस टायर्सवर TL चिन्हांकन असते आणि त्यांना सुसंगत रिम लागतात; ट्यूब-प्रकार टायर्सवर TT असते.',
      },
    ],
    questions: [
      {
        sortOrder: 1,
        prompt: 'What does TL on a two-wheeler tyre sidewall generally indicate?',
        promptHi: 'दोपहिया टायर के साइडवॉल पर TL का सामान्य अर्थ क्या है?',
        promptMr: 'दुचाकी टायरच्या साइडवॉलवर TL म्हणजे साधारणपणे काय?',
        options: ['Tubeless tyre', 'Tube-type tyre', 'Trailer load only', 'Temporary liner'],
        optionsHi: ['ट्यूबलेस टायर', 'ट्यूब-टाइप टायर', 'केवल ट्रेलर लोड', 'अस्थायी लाइनर'],
        optionsMr: ['ट्यूबलेस टायर', 'ट्यूब-प्रकार टायर', 'फक्त ट्रेलर लोड', 'तात्पुरता लायनर'],
        correctIndex: 0,
        explanation: 'TL denotes a tubeless tyre construction.',
      },
      {
        sortOrder: 2,
        prompt: 'Where should a mechanic verify the approved tyre size for a customer vehicle?',
        promptHi: 'ग्राहक वाहन के लिए अनुमोदित टायर आकार मैकेनिक को कहाँ जांचना चाहिए?',
        promptMr: 'ग्राहकाच्या वाहनासाठी मंजूर टायर आकार मेकॅनिकने कोठे तपासावा?',
        options: ['Vehicle owner manual / placard', 'Guess by eye', 'Any available rim', 'Only price list'],
        optionsHi: ['वाहन ओनर मैनुअल / प्लेकार्ड', 'अंदाजे से', 'कोई भी उपलब्ध रिम', 'केवल मूल्य सूची'],
        optionsMr: ['वाहन ओनर मॅन्युअल / फलक', 'अंदाजाने', 'कोणतीही उपलब्ध रिम', 'फक्त दरपत्रक'],
        correctIndex: 0,
        explanation: 'Always confirm fitment against the vehicle manufacturer manual or placard.',
      },
    ],
  },
  {
    code: 'MOD-WEAR-OBS',
    title: 'Tyre Wear & Damage Observation (Demo)',
    titleHi: 'टायर घिसाव और क्षति अवलोकन (डेमो)',
    titleMr: 'टायर झीज आणि नुकसान निरीक्षण (डेमो)',
    description: 'Observe tread depth indicators, uneven shoulder wear, and sidewall cuts neutrally.',
    descriptionHi: 'ट्रेड डेप्थ इंडिकेटर, असमान घिसाव और साइडवॉल कट का निष्पक्ष अवलोकन करें।',
    descriptionMr: 'ट्रेड डेप्थ इंडिकेटर, असमान झीज आणि साइडवॉल कटचे तटस्थ निरीक्षण करा.',
    difficulty: LearningDifficulty.FOUNDATIONAL,
    estimatedMinutes: 15,
    isRequiredFor: RecognitionTier.SKILLED,
    lessons: [
      {
        sortOrder: 1,
        title: 'Using a Tread Depth Gauge Safely',
        titleHi: 'ट्रेड डेप्थ गेज का सुरक्षित उपयोग',
        titleMr: 'ट्रेड डेप्थ गेजचा सुरक्षित वापर',
        content: 'Measure tread depth across center and shoulders when the tyre is stationary and clean. Do not declare an unchecked tyre safe.',
        contentHi: 'वाहन स्थिर होने पर केंद्र और किनारों पर ट्रेड गहराई मापें। बिना जांचे टायर को सुरक्षित घोषित न करें।',
        contentMr: 'वाहन थांबलेले असताना मध्यभागी आणि कडांवर ट्रेड खोली मोजा. न तपासलेला टायर सुरक्षित घोषित करू नका.',
      },
    ],
    questions: [
      {
        sortOrder: 1,
        prompt: 'If a tyre aspect was not inspected during a quick check, how should it be recorded?',
        promptHi: 'यदि किसी टायर पहलू की जांच नहीं की गई है, तो उसे कैसे दर्ज किया जाना चाहिए?',
        promptMr: 'त्वरित तपासणीदरम्यान टायरचा एखादा भाग तपासला नसल्यास तो कसा नोंदवावा?',
        options: ['Not observed / Uncertain', 'Automatically safe', 'Guaranteed new', 'Ignore'],
        optionsHi: ['देखा नहीं गया / अनिश्चित', 'स्वतः सुरक्षित', 'गारंटीड नया', 'अनदेखा करें'],
        optionsMr: ['पाहिले नाही / अनिश्चित', 'आपोआप सुरक्षित', 'नक्की नवीन', 'दुर्लक्ष करा'],
        correctIndex: 0,
        explanation: 'Unchecked aspects must never be marked safe.',
      },
    ],
  },
  {
    code: 'MOD-PRESSURE-CARE',
    title: 'Tyre Pressure & Valve Awareness (Demo)',
    titleHi: 'टायर प्रेशर और वाल्व जागरूकता (डेमो)',
    titleMr: 'टायर दाब आणि व्हॉल्व्ह जागरूकता (डेमो)',
    description: 'Cold tyre pressure checks, valve core inspection, and dust cap retention.',
    descriptionHi: 'कोल्ड टायर प्रेशर जांच, वाल्व कोर निरीक्षण और डस्ट कैप का महत्व।',
    descriptionMr: 'थंड टायर दाब तपासणी, व्हॉल्व्ह कोर निरीक्षण आणि डस्ट कॅपचे महत्त्व.',
    difficulty: LearningDifficulty.FOUNDATIONAL,
    estimatedMinutes: 10,
    isRequiredFor: null,
    lessons: [
      {
        sortOrder: 1,
        title: 'Why Cold Pressure Matters',
        titleHi: 'कोल्ड प्रेशर क्यों महत्वपूर्ण है',
        titleMr: 'थंड दाब का महत्त्वाचा आहे',
        content: 'Measure pressure before long rides when tyres are cool, using a calibrated pressure gauge.',
        contentHi: 'कैलिब्रेटेड गेज से टायर ठंडे होने पर दबाव मापें।',
        contentMr: 'कॅलिब्रेटेड गेज वापरून टायर थंड असताना दाब मोजा.',
      },
    ],
    questions: [
      {
        sortOrder: 1,
        prompt: 'When is tyre pressure reading most accurate?',
        promptHi: 'टायर प्रेशर रीडिंग कब सबसे सटीक होती है?',
        promptMr: 'टायर दाब मोजमाप केव्हा सर्वात अचूक असते?',
        options: ['When the tyre is cold', 'Immediately after highway riding', 'Without a gauge', 'In heavy rain only'],
        optionsHi: ['जब टायर ठंडा हो', 'हाईवे राइडिंग के तुरंत बाद', 'बिना गेज के', 'केवल भारी बारिश में'],
        optionsMr: ['टायर थंड असताना', 'हायवे राइडनंतर लगेच', 'गेजशिवाय', 'फक्त मुसळधार पावसात'],
        correctIndex: 0,
        explanation: 'Cold tyres reflect true baseline inflation pressure.',
      },
    ],
  },
  {
    code: 'MOD-FITMENT-CHECK',
    title: 'Product Information & Fitment Verification (Demo)',
    titleHi: 'उत्पाद जानकारी और फिटमेंट सत्यापन (डेमो)',
    titleMr: 'उत्पादन माहिती आणि फिटमेंट पडताळणी (डेमो)',
    description: 'Matching scooter and motorcycle tyre categories, direction arrows, and bead seating.',
    descriptionHi: 'स्कूटर/मोटरसाइकिल श्रेणी, रोटेशन तीर और बीड सीटिंग की जांच।',
    descriptionMr: 'स्कूटर/मोटरसायकल श्रेणी, रोटेशन बाण आणि बीड सीटिंगची पडताळणी.',
    difficulty: LearningDifficulty.FOUNDATIONAL,
    estimatedMinutes: 15,
    isRequiredFor: null,
    lessons: [
      {
        sortOrder: 1,
        title: 'Directional Arrows & Bead Protection',
        titleHi: 'रोटेशन तीर और बीड सुरक्षा',
        titleMr: 'रोटेशन बाण आणि बीड संरक्षण',
        content: 'Check sidewall rotation arrows before mounting and use rim protectors to avoid bead damage.',
        contentHi: 'माउंटिंग से पहले साइडवॉल रोटेशन तीर देखें और रिम प्रोटेक्टर का उपयोग करें।',
        contentMr: 'माउंटिंगपूर्वी साइडवॉल रोटेशन बाण तपासा आणि रिम प्रोटेक्टर वापरा.',
      },
    ],
    questions: [
      {
        sortOrder: 1,
        prompt: 'Why should rim protectors be used during tubeless tyre mounting?',
        promptHi: 'ट्यूबलेस टायर माउंट करते समय रिम प्रोटेक्टर का उपयोग क्यों करें?',
        promptMr: 'ट्यूबलेस टायर बसवताना रिम प्रोटेक्टर का वापरावेत?',
        options: ['Prevent rim & bead damage', 'Make tyre heavier', 'Increase air pressure', 'Skip balancing'],
        optionsHi: ['रिम और बीड क्षति रोकें', 'टायर भारी करें', 'हवा का दबाव बढ़ाएं', 'बैलेंसिंग छोड़ें'],
        optionsMr: ['रिम व बीडचे नुकसान टाळण्यासाठी', 'टायर जड करण्यासाठी', 'हवेचा दाब वाढवण्यासाठी', 'बॅलन्सिंग टाळण्यासाठी'],
        correctIndex: 0,
        explanation: 'Rim protectors prevent lever scratches that cause slow tubeless leaks.',
      },
    ],
  },
  {
    code: 'MOD-EQUIP-CARE',
    title: 'Workshop Equipment Care & Calibration (Demo)',
    titleHi: 'वर्कशॉप उपकरण देखभाल और कैलिब्रेशन (डेमो)',
    titleMr: 'वर्कशॉप उपकरणे काळजी आणि कॅलिब्रेशन (डेमो)',
    description: 'Maintain air gauges, puncture pluggers, and tyre levers for safe daily operations.',
    descriptionHi: 'दैनिक उपयोग के लिए एयर गेज, पंक्चर प्लगर और टायर लीवर की देखभाल करें।',
    descriptionMr: 'दैनंदिन वापरासाठी एअर गेज, पंक्चर प्लगर आणि टायर लीव्हरची काळजी घ्या.',
    difficulty: LearningDifficulty.INTERMEDIATE,
    estimatedMinutes: 12,
    isRequiredFor: null,
    lessons: [
      {
        sortOrder: 1,
        title: 'Daily Tool Inspection Checklist',
        titleHi: 'दैनिक उपकरण जांच सूची',
        titleMr: 'दैनंदिन साधन तपासणी यादी',
        content: 'Keep pressure gauges dry, clean reamers after use, and replace bent levers promptly.',
        contentHi: 'प्रेशर गेज को सूखा रखें और मुड़े हुए लीवर तुरंत बदलें।',
        contentMr: 'प्रेशर गेज कोरडे ठेवा आणि वाकलेले लीव्हर त्वरित बदला.',
      },
    ],
    questions: [
      {
        sortOrder: 1,
        prompt: 'What is a key sign a workshop pressure gauge needs recalibration or replacement?',
        promptHi: 'कैसे पता चलता है कि प्रेशर गेज को रीकैलिब्रेशन की आवश्यकता है?',
        promptMr: 'प्रेशर गेजला रीकॅलिब्रेशनची गरज असल्याचे मुख्य लक्षण कोणते?',
        options: ['Inconsistent readings vs reference gauge', 'Clean rubber grip', 'Readable dial', 'Stored in pouch'],
        optionsHi: ['संदर्भ गेज की तुलना में असंगत रीडिंग', 'साफ रबर ग्रिप', 'पठनीय डायल', 'पाउच में रखा'],
        optionsMr: ['संदर्भ गेजच्या तुलनेत विसंगत रीडिंग', 'स्वच्छ रबर ग्रिप', 'वाचण्यायोग्य डायल', 'पाउचमध्ये ठेवलेले'],
        correctIndex: 0,
        explanation: 'Drift against a known reference gauge indicates recalibration is needed.',
      },
    ],
  },
  {
    code: 'MOD-CUST-COMM',
    title: 'Transparent Customer Communication (Demo)',
    titleHi: 'पारदर्शी ग्राहक संवाद (डेमो)',
    titleMr: 'पारदर्शक ग्राहक संवाद (डेमो)',
    description: 'Explain observations clearly without pressure tactics or false safety guarantees.',
    descriptionHi: 'बिना दबाव के और झूठे दावों के बिना ग्राहक को स्पष्ट जानकारी दें।',
    descriptionMr: 'दबावाशिवाय आणि खोट्या हमीशिवाय ग्राहकांना स्पष्ट माहिती द्या.',
    difficulty: LearningDifficulty.INTERMEDIATE,
    estimatedMinutes: 10,
    isRequiredFor: null,
    lessons: [
      {
        sortOrder: 1,
        title: 'Neutral Advisory Etiquette',
        titleHi: 'निष्पक्ष सलाह शिष्टाचार',
        titleMr: 'तटस्थ सल्ला शिष्टाचार',
        content: 'Show the customer the observed condition directly and respect their choice of brand and dealer.',
        contentHi: 'ग्राहक को सीधे स्थिति दिखाएं और ब्रांड व डीलर चुनने की उनकी स्वतंत्रता का सम्मान करें।',
        contentMr: 'ग्राहकाला प्रत्यक्ष स्थिती दाखवा आणि त्यांच्या ब्रँड व डीलर निवडीचा आदर करा.',
      },
    ],
    questions: [
      {
        sortOrder: 1,
        prompt: 'When recommending a tyre check or replacement option, what must always be preserved?',
        promptHi: 'टायर जांच या बदलाव की सलाह देते समय क्या हमेशा सुरक्षित रहना चाहिए?',
        promptMr: 'टायर तपासणी किंवा बदलाचा सल्ला देताना काय नेहमी जपले पाहिजे?',
        options: ['Customer freedom of choice', 'Mandatory brand lock-in', 'Hidden pricing', 'Unverified safety guarantee'],
        optionsHi: ['ग्राहक की पसंद की स्वतंत्रता', 'अनिवार्य ब्रांड लॉक-इन', 'छिपी कीमत', 'असत्यापित गारंटी'],
        optionsMr: ['ग्राहकाचे निवडीचे स्वातंत्र्य', 'सक्तीचे ब्रँड बंधन', 'लपवलेले दर', 'असत्यापित हमी'],
        correctIndex: 0,
        explanation: 'Udaan strictly respects customer choice and transparent communication.',
      },
    ],
  },
  {
    code: 'MOD-RESP-ADVOCACY',
    title: 'Responsible Tyre Recommendation (Demo)',
    titleHi: 'जिम्मेदार टायर सिफारिश (डेमो)',
    titleMr: 'जबाबदार टायर शिफारस (डेमो)',
    description: 'How non-stocking and stocking mechanics issue genuine, quota-free Udaan referrals.',
    descriptionHi: 'नॉन-स्टॉकिंग और स्टॉकिंग मैकेनिक बिना कोटा के वास्तविक उड़ान रेफरल कैसे जारी करें।',
    descriptionMr: 'नॉन-स्टॉकिंग आणि स्टॉकिंग मेकॅनिक्स कोट्याशिवाय खरे उडाण रेफरल कसे देतात.',
    difficulty: LearningDifficulty.ADVANCED,
    estimatedMinutes: 15,
    prerequisiteCode: 'MOD-TYRE-TERMS',
    isRequiredFor: RecognitionTier.EXPERT,
    lessons: [
      {
        sortOrder: 1,
        title: 'Genuine Need Before Recommendation',
        titleHi: 'सिफारिश से पहले वास्तविक आवश्यकता',
        titleMr: 'शिफारशीपूर्वी खरी गरज',
        content: 'Only generate a referral when a customer genuinely needs a replacement tyre and wants dealer options.',
        contentHi: 'केवल तभी रेफरल बनाएं जब ग्राहक को वास्तव में टायर बदलने की आवश्यकता हो।',
        contentMr: 'ग्राहकाला खरोखर टायर बदलण्याची गरज असेल तेव्हाच रेफरल तयार करा.',
      },
    ],
    questions: [
      {
        sortOrder: 1,
        prompt: 'Does Udaan use sales quotas to qualify mechanics for equipment or recognition?',
        promptHi: 'क्या उड़ान उपकरण या पहचान के लिए बिक्री कोटा का उपयोग करता है?',
        promptMr: 'उडाण उपकरणे किंवा ओळखीसाठी विक्री कोटा वापरते का?',
        options: ['Never — eligibility is strictly non-sales', 'Yes, monthly quotas apply', 'Only for non-stocking shops', 'Only in Tier-1 cities'],
        optionsHi: ['कभी नहीं — पात्रता पूरी तरह गैर-बिक्री आधारित है', 'हाँ, मासिक कोटा लागू है', 'केवल नॉन-स्टॉकिंग के लिए', 'केवल बड़े शहरों में'],
        optionsMr: ['कधीच नाही — पात्रता पूर्णपणे विक्री-विरहित आहे', 'होय, मासिक कोटा लागू आहे', 'फक्त नॉन-स्टॉकिंगसाठी', 'फक्त मोठ्या शहरांत'],
        correctIndex: 0,
        explanation: 'Udaan never uses sales quotas for equipment or recognition.',
      },
    ],
  },
  {
    code: 'MOD-WARRANTY-ESC',
    title: 'Warranty & Technical Escalation Procedures (Demo)',
    titleHi: 'वारंटी और तकनीकी सहायता प्रक्रिया (डेमो)',
    titleMr: 'वॉरंटी आणि तांत्रिक मदत प्रक्रिया (डेमो)',
    description: 'Escalate technical fitment or warranty queries to authorized dealer/company support.',
    descriptionHi: 'तकनीकी फिटमेंट या वारंटी प्रश्नों को अधिकृत डीलर/कंपनी सहायता तक पहुंचाएं।',
    descriptionMr: 'तांत्रिक फिटमेंट किंवा वॉरंटी प्रश्न अधिकृत डीलर/कंपनी सहाय्याकडे पाठवा.',
    difficulty: LearningDifficulty.ADVANCED,
    estimatedMinutes: 12,
    prerequisiteCode: 'MOD-WEAR-OBS',
    isRequiredFor: RecognitionTier.EXPERT,
    lessons: [
      {
        sortOrder: 1,
        title: 'When to Escalate to Technical Support',
        titleHi: 'तकनीकी सहायता से कब संपर्क करें',
        titleMr: 'तांत्रिक सहाय्याकडे केव्हा संपर्क साधावा',
        content: 'Never guess official warranty eligibility or repair limits; open a support ticket or direct the customer to an authorized dealer.',
        contentHi: 'आधिकारिक वारंटी पात्रता का अनुमान न लगाएं; सहायता टिकट खोलें या अधिकृत डीलर के पास भेजें।',
        contentMr: 'अधिकृत वॉरंटी पात्रतेचा अंदाज लावू नका; सपोर्ट तिकीट उघडा किंवा अधिकृत डीलरकडे पाठवा.',
      },
    ],
    questions: [
      {
        sortOrder: 1,
        prompt: 'What should a mechanic do when unsure about official warranty coverage?',
        promptHi: 'आधिकारिक वारंटी कवरेज के बारे में अनिश्चित होने पर मैकेनिक को क्या करना चाहिए?',
        promptMr: 'अधिकृत वॉरंटीबाबत खात्री नसल्यास मेकॅनिकने काय करावे?',
        options: ['Escalate to authorized dealer / support desk', 'Promise replacement on the spot', 'Invent policy terms', 'Refuse receipt'],
        optionsHi: ['अधिकृत डीलर / सहायता डेस्क को भेजें', 'मौके पर बदलाव का वादा करें', 'नीति नियम गढ़ें', 'रसीद देने से मना करें'],
        optionsMr: ['अधिकृत डीलर / सपोर्ट डेस्ककडे पाठवा', 'जागेवरच बदलाचे आश्वासन द्या', 'नियम स्वतः तयार करा', 'पावती नाकारा'],
        correctIndex: 0,
        explanation: 'Always escalate official warranty or technical questions to authorized support.',
      },
    ],
  },
];

const KNOWLEDGE_ARTICLES = [
  {
    slug: 'kb-product-fitment-basics',
    category: 'Tyre Fitment Guidance',
    sourceType: KnowledgeSourceType.DEMO_EDUCATIONAL,
    title: 'Checking Two-Wheeler Tyre Size & Load Rating (Demo)',
    titleHi: 'दोपहिया टायर आकार और लोड रेटिंग जांचना (डेमो)',
    titleMr: 'दुचाकी टायर आकार आणि लोड रेटिंग तपासणे (डेमो)',
    body: 'General educational note: Always cross-check the sidewall marking with the vehicle manufacturer placard before fitment. Contact technical support for special fitment cases.',
    bodyHi: 'सामान्य शैक्षिक नोट: फिटमेंट से पहले हमेशा वाहन निर्माता प्लेकार्ड से साइडवॉल मार्किंग की जांच करें।',
    bodyMr: 'सामान्य शैक्षणिक टीप: फिटमेंटपूर्वी नेहमी वाहन उत्पादकाच्या फलकाशी साइडवॉल मार्किंग तपासा.',
  },
  {
    slug: 'kb-equipment-care',
    category: 'Workshop Equipment Support',
    sourceType: KnowledgeSourceType.DEMO_EDUCATIONAL,
    title: 'Maintaining Udaan Workshop Gauges & Repair Kits',
    titleHi: 'उड़ान वर्कशॉप गेज और रिपेयर किट का रखरखाव',
    titleMr: 'उडाण वर्कशॉप गेज आणि दुरुस्ती किटची देखभाल',
    body: 'Keep pressure gauges dry and report damaged tools via the Support Center for replacement review.',
    bodyHi: 'प्रेशर गेज को सूखा रखें और क्षतिग्रस्त उपकरण की सूचना सहायता केंद्र के माध्यम से दें।',
    bodyMr: 'प्रेशर गेज कोरडे ठेवा आणि खराब झालेल्या साधनांची माहिती सपोर्ट सेंटरद्वारे द्या.',
  },
  {
    slug: 'kb-referral-howto',
    category: 'Referral Assistance',
    sourceType: KnowledgeSourceType.VERIFIED_GUIDANCE,
    title: 'How Non-Stocking Mechanics Generate Customer Referrals',
    titleHi: 'नॉन-स्टॉकिंग मैकेनिक ग्राहक रेफरल कैसे बनाएं',
    titleMr: 'नॉन-स्टॉकिंग मेकॅनिक्स ग्राहक रेफरल कसे तयार करतात',
    body: 'Open the Refer tab, generate a customer QR/link, and let the customer choose any participating dealer hub. Referrals are valid for 14 days and carry no sales quota.',
    bodyHi: 'रेफर टैब खोलें, ग्राहक QR/लिंक बनाएं और ग्राहक को किसी भी सहभागी डीलर हब को चुनने दें।',
    bodyMr: 'रेफर टॅब उघडा, ग्राहक QR/लिंक तयार करा आणि ग्राहकाला कोणताही सहभागी डीलर हब निवडू द्या.',
  },
  {
    slug: 'kb-warranty-escalation',
    category: 'Warranty Guidance',
    sourceType: KnowledgeSourceType.VERIFIED_GUIDANCE,
    title: 'Warranty Claims & Official Technical Escalation',
    titleHi: 'वारंटी दावे और आधिकारिक तकनीकी सहायता',
    titleMr: 'वॉरंटी दावे आणि अधिकृत तांत्रिक मदत',
    body: 'Udaan prototype does not adjudicate official Eurogrip warranty claims. Direct customers to an authorized Eurogrip dealer with purchase invoice details.',
    bodyHi: 'उड़ान प्रोटोटाइप आधिकारिक वारंटी दावों का निर्णय नहीं करता। ग्राहकों को खरीद चालान के साथ अधिकृत डीलर के पास भेजें।',
    bodyMr: 'उडाण प्रोटोटाइप अधिकृत वॉरंटी दाव्यांचा निर्णय घेत नाही. ग्राहकांना खरेदी बिलासह अधिकृत डीलरकडे पाठवा.',
  },
  {
    slug: 'kb-udaan-participation',
    category: 'Udaan Participation',
    sourceType: KnowledgeSourceType.VERIFIED_GUIDANCE,
    title: 'Growth Passport & Needs-to-Value Eligibility Explained',
    titleHi: 'ग्रोथ पासपोर्ट और आवश्यकता-आधारित पात्रता की व्याख्या',
    titleMr: 'ग्रोथ पासपोर्ट आणि गरज-आधारित पात्रता स्पष्टीकरण',
    body: 'Equipment allocation is determined by verified workshop needs, safety gaps, and utilization reviews—never by tyre sales volume or brand exclusivity.',
    bodyHi: 'उपकरण आवंटन सत्यापित वर्कशॉप आवश्यकताओं और सुरक्षा कमियों से तय होता है, बिक्री मात्रा से नहीं।',
    bodyMr: 'उपकरण वाटप सत्यापित वर्कशॉप गरजा आणि सुरक्षितता त्रुटींवर ठरते, विक्रीवर नाही.',
  },
  {
    slug: 'kb-dealer-connectivity',
    category: 'Dealer Connectivity',
    sourceType: KnowledgeSourceType.VERIFIED_GUIDANCE,
    title: 'Connecting with Your Cluster Dealer Hub',
    titleHi: 'अपने क्लस्टर डीलर हब से जुड़ना',
    titleMr: 'तुमच्या क्लस्टर डीलर हबशी जोडणे',
    body: 'Approved equipment is dispatched to your assigned cluster dealer hub for handover acknowledgement. Use Equipment Tracking or open a support ticket if delayed.',
    bodyHi: 'स्वीकृत उपकरण हैंडओवर के लिए आपके क्लस्टर डीलर हब पर भेजे जाते हैं। देरी होने पर सहायता टिकट खोलें।',
    bodyMr: 'मंजूर उपकरणे हँडओव्हरसाठी तुमच्या क्लस्टर डीलर हबवर पाठवली जातात. विलंब झाल्यास सपोर्ट तिकीट उघडा.',
  },
];

export async function ensurePhase7DemoData(prisma: PrismaClient) {
  await prisma.recognitionPolicyVersion.upsert({
    where: { version: 'REC-v1.0' },
    update: {},
    create: {
      version: 'REC-v1.0',
      requiredFoundational: 2,
      requiredAdvanced: 2,
      validityDays: 365,
      notes: 'Proposed Udaan non-sales competency policy (Partner -> Skilled -> Expert).',
      isActive: true,
    },
  });

  for (const mod of LEARNING_MODULES) {
    const existing = await prisma.learningModule.findUnique({
      where: { code: mod.code },
    });
    if (!existing) {
      await prisma.learningModule.create({
        data: {
          code: mod.code,
          title: mod.title,
          titleHi: mod.titleHi,
          titleMr: mod.titleMr,
          description: mod.description,
          descriptionHi: mod.descriptionHi,
          descriptionMr: mod.descriptionMr,
          difficulty: mod.difficulty,
          estimatedMinutes: mod.estimatedMinutes,
          prerequisiteCode: mod.prerequisiteCode ?? null,
          isRequiredFor: mod.isRequiredFor,
          isDemoSeed: true,
          currentVersion: 1,
          versions: {
            create: {
              version: 1,
              passScorePct: 70,
              changelog: 'Initial Phase 7 demonstration curriculum',
            },
          },
          lessons: {
            create: mod.lessons,
          },
          questions: {
            create: mod.questions,
          },
        },
      });
    }
  }

  for (const art of KNOWLEDGE_ARTICLES) {
    await prisma.knowledgeArticle.upsert({
      where: { slug: art.slug },
      update: {},
      create: {
        ...art,
        isDemoSeed: true,
      },
    });
  }

  // Ensure Partner designation + Professional Identity Card for verified demo workshops
  const issuer = await prisma.user.findFirst({
    where: { username: { in: ['admin_national', 'dealer_pune'] } },
  });
  const verifiedWorkshops = await prisma.workshop.findMany({
    where: { verificationStatus: VerificationStatus.VERIFIED, isDemoSeed: true },
  });

  if (issuer) {
    for (const ws of verifiedWorkshops) {
      const existingPartner = await prisma.recognitionAward.findFirst({
        where: {
          workshopId: ws.id,
          userId: null,
          level: RecognitionTier.PARTNER,
          status: RecognitionAwardStatus.ACTIVE,
        },
      });
      if (!existingPartner) {
        await prisma.recognitionAward.create({
          data: {
            workshopId: ws.id,
            userId: null,
            level: RecognitionTier.PARTNER,
            status: RecognitionAwardStatus.ACTIVE,
            policyVersion: 'REC-v1.0',
            issuedById: issuer.id,
            history: {
              create: {
                action: 'ISSUED',
                actorId: issuer.id,
                notes: 'Verified workshop Partner designation (non-sales participation)',
              },
            },
          },
        });
      }

      const existingCard = await prisma.professionalIdentityCard.findFirst({
        where: { workshopId: ws.id, userId: null, isActive: true },
      });
      if (!existingCard && ws.influenceId) {
        const publicToken = createHash('sha256')
          .update(`udaan-id-card:${ws.influenceId}`)
          .digest('hex')
          .slice(0, 24);
        await prisma.professionalIdentityCard.create({
          data: {
            workshopId: ws.id,
            userId: null,
            publicToken,
            displayLevel: RecognitionTier.PARTNER,
            isActive: true,
          },
        });
      }
    }
  }

  // Seed initial welcome notification & recurring engagement task for Pune demo mechanic
  const mech = await prisma.user.findUnique({ where: { username: 'mech_pune_ns' } });
  const wsPune = await prisma.workshop.findUnique({
    where: { influenceId: 'UDN-MH-PNQ-0001' },
  });
  if (mech && wsPune) {
    await prisma.notification.upsert({
      where: { dedupeKey: `welcome-phase7-${mech.id}` },
      update: {},
      create: {
        userId: mech.id,
        eventType: 'LEARNING_MODULE_AVAILABLE',
        dedupeKey: `welcome-phase7-${mech.id}`,
        title: 'Foundational Learning Modules Ready',
        body: 'Complete 2 foundational modules and practical check to qualify for Udaan Skilled recognition.',
        linkPath: '/m/learning',
      },
    });
    const existingTask = await prisma.recurringEngagementTask.findFirst({
      where: { workshopId: wsPune.id, taskType: 'QUARTERLY_TYRE_HEALTH_CHECK' },
    });
    if (!existingTask) {
      await prisma.recurringEngagementTask.create({
        data: {
          workshopId: wsPune.id,
          taskType: 'QUARTERLY_TYRE_HEALTH_CHECK',
          title: 'Log routine tyre-health observations during customer visits',
          dueAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });
    }
  }
}
