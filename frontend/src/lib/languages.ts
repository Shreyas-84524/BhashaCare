import type { LanguageCode } from "@/lib/types";

export type LanguageOption = {
  code: LanguageCode;
  name: string;
  nativeName: string;
  speechLocale: string;
  ttsSupportedNote?: string;
};

export const LANGUAGES: LanguageOption[] = [
  { code: "en", name: "English", nativeName: "English", speechLocale: "en-IN" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", speechLocale: "hi-IN" },
  { code: "mr", name: "Marathi", nativeName: "मराठी", speechLocale: "mr-IN" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી", speechLocale: "gu-IN" },
  {
    code: "bho",
    name: "Bhojpuri",
    nativeName: "भोजपुरी",
    speechLocale: "hi-IN",
    ttsSupportedNote: "Uses Hindi speech fallback when native Bhojpuri voice is unavailable.",
  },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ", speechLocale: "pa-IN" },
];

export function getLanguageOption(code: LanguageCode): LanguageOption {
  return LANGUAGES.find(item => item.code === code) ?? LANGUAGES[0];
}

export type VoiceCommandMatch = {
  intent:
    | "medicines"
    | "availability"
    | "book"
    | "history"
    | "alarm"
    | "notifications"
    | "doctor"
    | "pad"
    | "last-consultation"
    | "last-prescription"
    | "add-symptom"
    | "unknown";
  href?: string;
  spokenReply: Record<LanguageCode, string>;
};

export const SAMPLE_VOICE_COMMANDS: string[] = [
  "Show my medicines",
  "Which doctor is available?",
  "Book an appointment",
  "Show my medical history",
  "Remind me to take my medicine",
];

export function parseVoiceCommand(rawText: string): VoiceCommandMatch {
  const q = rawText.trim().toLowerCase();

  if (q.includes("previous consultation") || q.includes("last consultation") || q.includes("पिछली")) {
    return {
      intent: "last-consultation",
      href: "/services/patient-history?filter=consultation",
      spokenReply: {
        en: "Opening your most recent confirmed consultation in Patient History.",
        hi: "आपकी पिछली परामर्श जानकारी मेडिकल हिस्ट्री में खोली जा रही है।",
        mr: "तुमचा मागील सल्लामसलत तपशील मेडिकल हिस्ट्रीमध्ये उघडत आहे.",
        gu: "તમારી અગાઉની તપાસની વિગત મેડિકલ હિસ્ટ્રીમાં ખોલી રહ્યા છીએ.",
        bho: "राउर पिछला डॉक्टर सलाह मेडिकल हिस्ट्री में खुल रहल बा।",
        pa: "ਤੁਹਾਡੀ ਪਿਛਲੀ ਡਾਕਟਰੀ ਸਲਾਹ ਮੈਡੀਕਲ ਹਿਸਟਰੀ ਵਿੱਚ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  if (q.includes("prescribe") || q.includes("prescription") || q.includes("last time")) {
    return {
      intent: "last-prescription",
      href: "/services/patient-history?filter=prescription",
      spokenReply: {
        en: "Showing the medicines prescribed during your last doctor visit.",
        hi: "पिछली बार डॉक्टर द्वारा लिखी गई दवाइयाँ दिखाई जा रही हैं।",
        mr: "मागील भेटीत डॉक्टरांनी लिहिलेली औषधे दाखवत आहे.",
        gu: "અગાઉની મુલાકાતમાં ડૉક્ટરે લખેલી દવાઓ બતાવી રહ્યા છીએ.",
        bho: "पिछला बेर डॉक्टर जवन दवाई लिखले रहन ऊ देखावल जा रहल बा।",
        pa: "ਪਿਛਲੀ ਮੁਲਾਕਾਤ ਵਿੱਚ ਡਾਕਟਰ ਵੱਲੋਂ ਲਿਖੀਆਂ ਦਵਾਈਆਂ ਦਿਖਾ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  if (q.includes("symptom") || q.includes("update about")) {
    return {
      intent: "add-symptom",
      href: "/services/patient-history?compose=symptom",
      spokenReply: {
        en: "Opening the symptom update form in your health history.",
        hi: "आपकी स्वास्थ्य स्थिति जोड़ने का फ़ॉर्म खोला जा रहा है।",
        mr: "तुमची लक्षणे नोंदवण्याचा फॉर्म उघडत आहे.",
        gu: "તમારા લક્ષણો નોંધવા માટે ફોર્મ ખોલી રહ્યા છીએ.",
        bho: "राउर लक्षण लिखे वाला फॉर्म खुल रहल बा।",
        pa: "ਤੁਹਾਡੇ ਲੱਛਣ ਦਰਜ ਕਰਨ ਵਾਲਾ ਫਾਰਮ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  if (q.includes("remind") || q.includes("alarm")) {
    return {
      intent: "alarm",
      href: "/services/medicine-alarm",
      spokenReply: {
        en: "Opening the Medicine Alarm System so you can review or test your next reminder.",
        hi: "दवा अलार्म सिस्टम खोला जा रहा है जहाँ आप अगला रिमाइंडर देख सकते हैं।",
        mr: "औषध अलार्म सिस्टीम उघडत आहे जिथे तुम्ही पुढील रिमाइंडर पाहू शकता.",
        gu: "દવા એલાર્મ સિસ્ટમ ખોલી રહ્યા છીએ જ્યાં તમે આગળનું રિમાઇન્ડર જોઈ શકો છો.",
        bho: "दवाई अलार्म पेज खुल रहल बा जहाँ राउर अगला रिमाइंडर बा।",
        pa: "ਦਵਾਈ ਅਲਾਰਮ ਸਿਸਟਮ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ ਜਿੱਥੇ ਤੁਸੀਂ ਅਗਲਾ ਰਿਮਾਈਂਡਰ ਦੇਖ ਸਕਦੇ ਹੋ।",
      },
    };
  }

  if (q.includes("medicine") || q.includes("dawai") || q.includes("दवा")) {
    return {
      intent: "medicines",
      href: "/services/medicine-alarm",
      spokenReply: {
        en: "Showing today’s prescribed medicine schedule and doses.",
        hi: "आज की निर्धारित दवाइयों की सूची दिखाई जा रही है।",
        mr: "आजच्या निर्धारित औषधांची यादी दाखवत आहे.",
        gu: "આજની સૂચવેલી દવાઓની યાદી બતાવી રહ્યા છીએ.",
        bho: "आज के दवाई वाला टाइमटेबल देखावल जा रहल बा।",
        pa: "ਅੱਜ ਦੀਆਂ ਨਿਰਧਾਰਤ ਦਵਾਈਆਂ ਦੀ ਸੂਚੀ ਦਿਖਾ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  if (q.includes("notification") || q.includes("alert") || q.includes("missed")) {
    return {
      intent: "notifications",
      href: "/services/medicine-notifications",
      spokenReply: {
        en: "Opening your Medicine Notifications center.",
        hi: "आपकी दवा सूचनाएँ खोली जा रही हैं।",
        mr: "तुमचे औषध सूचना केंद्र उघडत आहे.",
        gu: "તમારું દવા સૂચના કેન્દ્ર ખોલી રહ્યા છીએ.",
        bho: "राउर दवाई सूचना वाला पेज खुल रहल बा।",
        pa: "ਤੁਹਾਡਾ ਦਵਾਈ ਸੂਚਨਾ ਕੇਂਦਰ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  if (q.includes("available") || q.includes("which doctor") || q.includes("book") || q.includes("appointment") || q.includes("डॉक्टर")) {
    const isBook = q.includes("book") || q.includes("appointment");
    return {
      intent: isBook ? "book" : "availability",
      href: "/services/doctor-availability",
      spokenReply: {
        en: isBook
          ? "Opening Live Doctor Availability so you can pick an open slot."
          : "Showing currently available doctors and estimated waiting times.",
        hi: "उपलब्ध डॉक्टरों और अपॉइंटमेंट स्लॉट की लाइव सूची खोली जा रही है।",
        mr: "उपलब्ध डॉक्टर आणि अपॉइंटमेंट वेळापत्रक उघडत आहे.",
        gu: "ઉપલબ્ધ ડૉક્ટરો અને એપોઇન્ટમેન્ટ સ્લોટ બતાવી રહ્યા છીએ.",
        bho: "अभी उपलब्ध डॉक्टर लोग के लाइव चार्ट खुल रहल बा।",
        pa: "ਉਪਲਬਧ ਡਾਕਟਰਾਂ ਅਤੇ ਅਪਾਇੰਟਮੈਂਟ ਸਲੋਟਾਂ ਦੀ ਲਾਈਵ ਸੂਚੀ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  if (q.includes("history") || q.includes("story") || q.includes("record") || q.includes("इतिहास")) {
    return {
      intent: "history",
      href: "/services/patient-history",
      spokenReply: {
        en: "Opening your Patient Medical History and Health Story.",
        hi: "आपकी मेडिकल हिस्ट्री और हेल्थ स्टोरी खोली जा रही है।",
        mr: "तुमचा वैद्यकीय इतिहास आणि हेल्थ स्टोरी उघडत आहे.",
        gu: "તમારો મેડિકલ ઇતિਹਾਸ અને હેલ્થ સ્ટોਰੀ ખોલી રહ્યા છીએ.",
        bho: "राउर मेडिकल हिस्ट्री आ हेल्थ स्टोरी खुल रहल बा।",
        pa: "ਤੁਹਾਡਾ ਮੈਡੀਕਲ ਇਤਿਹਾਸ ਅਤੇ ਹੈਲਥ ਸਟੋਰੀ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  if (q.includes("pad") || q.includes("handwriting")) {
    return {
      intent: "pad",
      href: "/services/description-pad",
      spokenReply: {
        en: "Navigating to the clinician Description Pad.",
        hi: "डॉक्टर डिस्क्रिप्शन पैड खोला जा रहा है।",
        mr: "डॉक्टर डिस्क्रिप्शन पॅड उघडत आहे.",
        gu: "ડૉક્ટર ડિસ્ક્રિપ્શન પેડ ખોલી રહ્યા છીએ.",
        bho: "डॉक्टर के डिस्क्रिप्शन पैड खुल रहल बा।",
        pa: "ਡਾਕਟਰ ਡਿਸਕ੍ਰਿਪਸ਼ਨ ਪੈਡ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  if (q.includes("doctor workspace") || q.includes("consultation queue")) {
    return {
      intent: "doctor",
      href: "/services/doctor-interface",
      spokenReply: {
        en: "Navigating to the Doctor Consultation Interface.",
        hi: "डॉक्टर कंसल्टेशन इंटरफ़ेस खोला जा रहा है।",
        mr: "डॉक्टर सल्लामसलत कार्यक्षेत्र उघडत आहे.",
        gu: "ડૉક્ટર કન્સલ્ટેશન વર્કસ્પેસ ખોલી રહ્યા છીએ.",
        bho: "डॉक्टर वाला वर्कस्पेस खुल रहल बा।",
        pa: "ਡਾਕਟਰ ਕੰਸਲਟੇਸ਼ਨ ਇੰਟਰਫੇਸ ਖੋਲ੍ਹ ਰਹੇ ਹਾਂ।",
      },
    };
  }

  return {
    intent: "unknown",
    spokenReply: {
      en: "Try saying: “Show my medicines”, “Which doctor is available?”, “Book an appointment”, or “Show my medical history.”",
      hi: "कृपया बोलें: “Show my medicines”, “Which doctor is available?”, या “Show my medical history.”",
      mr: "कृपया म्हणा: “Show my medicines”, “Which doctor is available?”, किंवा “Show my medical history.”",
      gu: "કૃપા કરીને બોલો: “Show my medicines”, “Which doctor is available?”, અથવા “Show my medical history.”",
      bho: "कृपया बोलीं: “Show my medicines”, “Which doctor is available?”, भा “Show my medical history.”",
      pa: "ਕਿਰਪਾ ਕਰਕੇ ਕਹੋ: “Show my medicines”, “Which doctor is available?”, ਜਾਂ “Show my medical history.”",
    },
  };
}
