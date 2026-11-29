import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env.js";
import { requireAuth } from "../middleware/auth.js";
import type { ExtractedMedicineCandidate, LanguageCode } from "../types/domain.js";

const router = Router();

const LANG_NAMES: Record<LanguageCode, string> = {
  en: "English",
  hi: "Hindi",
  mr: "Marathi",
  gu: "Gujarati",
  bho: "Bhojpuri",
  pa: "Punjabi",
};

const transcribeSchema = z.object({
  transcript: z.string().trim().min(1).max(1000),
  language: z.enum(["en", "hi", "mr", "gu", "bho", "pa"]).default("en"),
});

const translateSchema = z.object({
  text: z.string().trim().min(1).max(2000),
  fromLang: z.enum(["en", "hi", "mr", "gu", "bho", "pa"]),
  toLang: z.enum(["en", "hi", "mr", "gu", "bho", "pa"]),
});

const ocrSchema = z.object({
  hintText: z.string().max(4000).optional().default(""),
  imageDataUrl: z.string().optional(),
});

function parseVoiceCommand(rawText: string) {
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
        gu: "તમારો મેડિકલ ઇતિહાਸ અને હેલ્થ સ્ટોਰੀ ખોલી રહ્યા છીએ.",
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

router.post("/voice/transcribe", requireAuth, (req, res, next) => {
  try {
    const input = transcribeSchema.parse(req.body);
    res.status(200).json({
      transcript: input.transcript,
      simulated: true,
      languageName: LANG_NAMES[input.language],
      command: parseVoiceCommand(input.transcript),
    });
  } catch (err) {
    next(err);
  }
});

router.post("/voice/translate", requireAuth, async (req, res, next) => {
  try {
    const { text, fromLang, toLang } = translateSchema.parse(req.body);
    const trimmed = text.trim();
    const lowered = trimmed.toLowerCase();
    const uncertain =
      lowered.includes("thoda") ||
      lowered.includes("हल्का") ||
      lowered.includes("approx") ||
      trimmed.length < 8;

    if (fromLang === toLang) {
      res.status(200).json({ translatedText: trimmed, uncertain: false, simulated: false });
      return;
    }

    // Optional live Gemini translation if GEMINI_API_KEY is configured
    if (env.geminiApiKey) {
      try {
        const prompt = `Translate this clinical statement accurately from ${LANG_NAMES[fromLang]} to ${LANG_NAMES[toLang]}. Return only the translated sentence without quotes or extra commentary:\n\n${trimmed}`;
        const apiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          },
        );
        if (apiRes.ok) {
          const data = (await apiRes.json()) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const out = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (out) {
            res.status(200).json({ translatedText: out, uncertain, simulated: false });
            return;
          }
        }
      } catch {
        // Fall through cleanly to deterministic demo translator
      }
    }

    const dictionary: Array<{ matches: string[]; en: string; hi: string; mr: string; gu: string; bho: string; pa: string }> = [
      {
        matches: ["sugar", "शुगर", "साखर", "શુગર", "ਸ਼ੂਗਰ"],
        en: "Take medication after breakfast and check fasting blood sugar once a week.",
        hi: "नाश्ते के बाद दवा लें और सप्ताह में एक बार खाली पेट शुगर की जाँच करें।",
        mr: "नाश्त्यानंतर औषध घ्या आणि आठवड्यातून एकदा उपाशीपोटी साखर तपासा.",
        gu: "નાસ્તા પછી દવા લો અને અઠવાડિયામાં એકવાર ભૂખ્યા પેટે શુગર તપાસો.",
        bho: "नाश्ता के बाद दवाई खाईं आ हफ्ते में एक बेर खाली पेट शुगर जाँच कराईं।",
        pa: "ਨਾਸ਼ਤੇ ਤੋਂ ਬਾਅਦ ਦਵਾਈ ਲਓ ਅਤੇ ਹਫ਼ਤੇ ਵਿੱਚ ਇੱਕ ਵਾਰ ਖਾਲੀ ਪੇਟ ਸ਼ੂਗਰ ਚੈੱਕ ਕਰਵਾਓ।",
      },
      {
        matches: ["dizzy", "चक्कर", "ચક્કર", "ਚੱਕਰ"],
        en: "I feel dizzy when standing up in the morning.",
        hi: "सुबह खड़े होने पर मुझे हल्का चक्कर महसूस होता है।",
        mr: "सकाळी उठल्यावर मला थोडा चक्कर आल्यासारखे वाटते.",
        gu: "સવારે ઊભા થતી વખતે મને હળવા ચક્કર આવે છે.",
        bho: "भोर में उठला पर हमरा हल्का चक्कर आवता।",
        pa: "ਸਵੇਰੇ ਉੱਠਣ ਵੇਲੇ ਮੈਨੂੰ ਹਲਕਾ ਚੱਕਰ ਮਹਿਸੂਸ ਹੁੰਦਾ ਹੈ।",
      },
      {
        matches: ["पानी", "water", "पाणी", "પાਣੀ"],
        en: "Please drink plenty of water and avoid skipping lunch before your tablet.",
        hi: "कृपया पर्याप्त पानी पिएं और गोली से पहले दोपहर का खाना न छोड़ें।",
        mr: "कृपया पुरेसे पाणी प्या आणि गोळीपूर्वी दुपारचे जेवण टाळू नका.",
        gu: "કૃપા કરીને પૂરતું પાણી પીઓ અને ગોળી પહેલાં બપોરનું ભોજન ન ટાળો.",
        bho: "कृपया खूब पानी पीहीं आ गोली खाए से पहिले खाना मत छोड़ीं।",
        pa: "ਕਿਰਪਾ ਕਰਕੇ ਕਾਫ਼ੀ ਪਾਣੀ ਪੀਓ ਅਤੇ ਗੋਲੀ ਤੋਂ ਪਹਿਲਾਂ ਦੁਪਹਿਰ ਦਾ ਖਾਣਾ ਨਾ ਛੱਡੋ।",
      },
    ];

    const found = dictionary.find(entry => entry.matches.some(m => lowered.includes(m)));
    if (found) {
      res.status(200).json({ translatedText: found[toLang], uncertain, simulated: true });
      return;
    }

    res.status(200).json({
      translatedText: `[${LANG_NAMES[toLang]} translation from ${LANG_NAMES[fromLang]} — Demo] ${trimmed}`,
      uncertain,
      simulated: true,
    });
  } catch (err) {
    next(err);
  }
});

router.post("/ocr/prescription", requireAuth, (req, res, next) => {
  try {
    const { hintText } = ocrSchema.parse(req.body ?? {});
    const lowered = hintText.toLowerCase();
    const now = Date.now();

    const candidates: ExtractedMedicineCandidate[] = [
      {
        id: `ocr-${now}-1`,
        rawText: "Tab Metformn 500mg BD x 30d",
        medicineName: "Metformin SR",
        strength: "500 mg",
        dosage: "1 tablet",
        frequency: "Twice daily",
        timingSlot: "morning",
        scheduledTime: "08:00",
        durationDays: 30,
        instructions: "After breakfast & dinner",
        uncertainWords: ["Metformn", "BD"],
        suggestions: ["Metformin SR", "Metformin HCl", "Glimepiride"],
      },
      {
        id: `ocr-${now}-2`,
        rawText: lowered.includes("para") ? "Tab Paracetmol 650mg SOS" : "Tab Pantoprazol 40mg OD AC",
        medicineName: lowered.includes("para") ? "Paracetamol" : "Pantoprazole",
        strength: lowered.includes("para") ? "650 mg" : "40 mg",
        dosage: "1 tablet",
        frequency: lowered.includes("para") ? "As needed (max 3/day)" : "Once before breakfast",
        timingSlot: "morning",
        scheduledTime: "07:30",
        durationDays: lowered.includes("para") ? 5 : 14,
        instructions: lowered.includes("para") ? "Take only if fever or body ache" : "30 minutes before breakfast",
        uncertainWords: lowered.includes("para") ? ["Paracetmol", "SOS"] : ["Pantoprazol", "AC"],
        suggestions: lowered.includes("para")
          ? ["Paracetamol 650 mg", "Paracetamol 500 mg"]
          : ["Pantoprazole 40 mg", "Omeprazole 20 mg", "Rabeprazole 20 mg"],
      },
    ];

    res.status(200).json({ candidates, simulated: true });
  } catch (err) {
    next(err);
  }
});

export default router;
