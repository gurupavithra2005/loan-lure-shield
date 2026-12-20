import { extractUrls, inspectLink, type LinkInspection } from "@/lib/linkInspector";

export type CategoryKey =
  | "urgency"
  | "fees"
  | "links"
  | "sensitive"
  | "promises"
  | "impersonation"
  | "permissions";

export type RiskVerdict = "safe" | "suspicious" | "high";

export interface RiskFlag {
  start: number;
  end: number;
  phrase: string;
  category: CategoryKey;
}

export interface CategoryResult {
  key: CategoryKey;
  score: number;
  triggers: string[];
}

export interface ScanResult {
  riskScore: number;
  verdict: RiskVerdict;
  confidence: number;
  flags: RiskFlag[];
  categories: CategoryResult[];
  links: LinkInspection[];
  trustSignals: Array<"disclaimer" | "informational" | "no-pressure">;
  language: "English" | "Tamil" | "Tanglish" | "Mixed";
}

interface Rule {
  regex: RegExp;
  weight: number;
}

const CATEGORY_ORDER: CategoryKey[] = [
  "urgency",
  "fees",
  "links",
  "sensitive",
  "promises",
  "impersonation",
  "permissions",
];

const CATEGORY_WEIGHT: Record<CategoryKey, number> = {
  urgency: 1,
  fees: 1.2,
  links: 1.45,
  sensitive: 1.35,
  promises: 1.05,
  impersonation: 1.2,
  permissions: 1.15,
};

const RULES: Record<Exclude<CategoryKey, "links" | "impersonation">, Rule[]> = {
  urgency: [
    { regex: /offer\s+expires?\s+today/gi, weight: 26 },
    { regex: /apply\s+within\s+5\s*(?:mins?|minutes?)/gi, weight: 27 },
    { regex: /final\s+notice/gi, weight: 24 },
    { regex: /last\s+chance/gi, weight: 23 },
    { regex: /\budane\b|\budan[eai]\b|உடனே/giu, weight: 22 },
    { regex: /indru\s+mattum|இன்று\s+மட்டும்/giu, weight: 25 },
    { regex: /avasarama|அவசரமாக/giu, weight: 22 },
    { regex: /closes?\s+tonight|limited\s+time\s+only/gi, weight: 20 },
    { regex: /கடைசி\s+வாய்ப்பு/gu, weight: 24 },
  ],
  fees: [
    { regex: /processing\s+fee/gi, weight: 34 },
    { regex: /pay\s+(?:the\s+)?gst\s+first/gi, weight: 34 },
    { regex: /insurance\s+deposit/gi, weight: 35 },
    { regex: /registration\s+charge/gi, weight: 30 },
    { regex: /refundable\s+fee/gi, weight: 35 },
    { regex: /advance\s+amount/gi, weight: 28 },
    { regex: /munpanam|முன்பணம்/giu, weight: 34 },
    { regex: /fee\s+pay\s+pannunga/giu, weight: 35 },
    { regex: /செயலாக்கக்\s+கட்டணம்/gu, weight: 34 },
    { regex: /பணம்\s+அனுப்புங்கள்/gu, weight: 33 },
    { regex: /pay\s+(?:a\s+)?(?:fee|deposit|charge)\s+(?:now|first)/gi, weight: 34 },
  ],
  sensitive: [
    { regex: /\bOTP\b/gi, weight: 31 },
    { regex: /\bUPI\s+PIN\b/gi, weight: 35 },
    { regex: /\bCVV\b|\bATM\s+PIN\b/gi, weight: 34 },
    { regex: /\bpassword\b/gi, weight: 31 },
    { regex: /Aadhaar\s+(?:photo|card)\s+(?:on|via)\s+WhatsApp/gi, weight: 40 },
    { regex: /PAN\s+(?:photo\s+)?(?:on|via)\s+WhatsApp/gi, weight: 40 },
    { regex: /\bAnyDesk\b|\bTeamViewer\b/gi, weight: 38 },
    { regex: /screen\s+share/gi, weight: 34 },
    { regex: /OTP\s+sollunga/giu, weight: 38 },
    { regex: /PIN\s+அனுப்பவும்/gu, weight: 38 },
    { regex: /(?:send|share|tell\s+us)\s+(?:your\s+)?(?:OTP|UPI\s+PIN|CVV|ATM\s+PIN)/gi, weight: 38 },
  ],
  promises: [
    { regex: /0\s*%\s*interest|zero\s+interest/gi, weight: 26 },
    { regex: /no\s+CIBIL\s+(?:check|score)/gi, weight: 32 },
    { regex: /guaranteed\s+approval/gi, weight: 34 },
    { regex: /no\s+documents?\s+required/gi, weight: 32 },
    { regex: /instant\s+₹?\s?5\s*(?:lakh|l)/giu, weight: 34 },
    { regex: /without\s+verification/gi, weight: 30 },
    { regex: /உறுதியான\s+கடன்/gu, weight: 34 },
    { regex: /ஆவணங்கள்\s+தேவையில்லை/gu, weight: 32 },
    { regex: /CIBIL\s+தேவையில்லை/giu, weight: 32 },
    { regex: /vatti\s+illa/giu, weight: 29 },
  ],
  permissions: [
    { regex: /allow\s+contacts?\s+access/gi, weight: 50 },
    { regex: /gallery\s+permission/gi, weight: 42 },
    { regex: /auto\s+debit\s+without\s+consent/gi, weight: 50 },
    { regex: /contacts?-ku\s+send\s+pannuvom/giu, weight: 50 },
    { regex: /உங்கள்\s+தொடர்புகளை\s+அனுமதிக்க/gu, weight: 42 },
  ],
};

const LINK_TEXT_RULES: Rule[] = [
  { regex: /\.apk\b/gi, weight: 72 },
  { regex: /download\b[^\n]{0,100}?\bapk\b/gi, weight: 72 },
  { regex: /install\s+(?:this\s+)?loan\s+app/gi, weight: 72 },
];

const SAFETY_CONTEXT = /never\s+(?:share|send|reveal)|do\s+not\s+(?:share|send|reveal)|don't\s+(?:share|send|reveal)|never\s+ask\s+for|will\s+never\s+ask|பகிர\s+வேண்டாம்|அனுப்ப\s+வேண்டாம்|கேட்கமாட்டோம்|யாரிடமும்\s+பகிராதீர்கள்/iu;
const DISCLAIMER = /never\s+ask\s+for\s+(?:your\s+)?(?:OTP|PIN)|never\s+share\s+(?:your\s+)?(?:OTP|UPI\s+PIN)|do\s+not\s+share\s+(?:your\s+)?(?:OTP|PIN)|பகிர\s+வேண்டாம்|யாரிடமும்\s+பகிராதீர்கள்/iu;
const INFORMATIONAL = /for\s+information\s+only|informational\s+(?:alert|message)|no\s+action\s+required|official\s+safety\s+alert|தகவலுக்காக\s+மட்டும்|நடவடிக்கை\s+தேவையில்லை|info\s+mattum/iu;
const TANGLISH_MARKERS = /\b(?:udane|indru|mattum|avasarama|pannunga|sollunga|venuma|munpanam|vatti|illa|pannuvom|anupunga)\b/iu;
const TAMIL_SCRIPT = /[\u0B80-\u0BFF]/u;
const LATIN_SCRIPT = /[a-z]/iu;

function inSafetyContext(text: string, start: number, end: number): boolean {
  const context = text.slice(Math.max(0, start - 45), Math.min(text.length, end + 20));
  return SAFETY_CONTEXT.test(context);
}

function detectLanguage(text: string): ScanResult["language"] {
  const hasTamil = TAMIL_SCRIPT.test(text);
  const hasLatin = LATIN_SCRIPT.test(text);
  const hasTanglish = TANGLISH_MARKERS.test(text);
  if (hasTamil && hasLatin) return "Mixed";
  if (hasTamil) return "Tamil";
  if (hasTanglish) return "Tanglish";
  return hasLatin ? "English" : "English";
}

export function verdictForScore(score: number): RiskVerdict {
  if (score >= 60) return "high";
  if (score >= 30) return "suspicious";
  return "safe";
}

export function scanMessage(text: string): ScanResult {
  const flags: RiskFlag[] = [];
  const categoryPoints: Record<CategoryKey, number> = {
    urgency: 0,
    fees: 0,
    links: 0,
    sensitive: 0,
    promises: 0,
    impersonation: 0,
    permissions: 0,
  };
  const categoryTriggers: Record<CategoryKey, string[]> = {
    urgency: [],
    fees: [],
    links: [],
    sensitive: [],
    promises: [],
    impersonation: [],
    permissions: [],
  };
  const record = (category: CategoryKey, phrase: string, start: number, end: number, weight: number) => {
    categoryPoints[category] += weight;
    if (!categoryTriggers[category].includes(phrase)) categoryTriggers[category].push(phrase);
    flags.push({ start, end, phrase, category });
  };

  for (const category of ["urgency", "fees", "sensitive", "promises", "permissions"] as const) {
    for (const rule of RULES[category]) {
      for (const match of text.matchAll(rule.regex)) {
        const phrase = match[0];
        const start = match.index ?? 0;
        const end = start + phrase.length;
        if (category === "sensitive" && inSafetyContext(text, start, end)) continue;
        record(category, phrase, start, end, rule.weight);
      }
    }
  }

  for (const rule of LINK_TEXT_RULES) {
    for (const match of text.matchAll(rule.regex)) {
      const phrase = match[0];
      const start = match.index ?? 0;
      record("links", phrase, start, start + phrase.length, rule.weight);
    }
  }

  const links = extractUrls(text).map(({ value }) => inspectLink(value));
  for (const occurrence of extractUrls(text)) {
    const inspection = inspectLink(occurrence.value);
    if (inspection.riskScore > 0) {
      record("links", occurrence.value, occurrence.start, occurrence.end, Math.max(30, inspection.riskScore));
    }
  }

  const agencyClaim = /\b(?:RBI|PM\s+Mudra|government\s+subsidy|bank\s+subsidy|SBI|HDFC|ICICI|Axis)\b|(?:அரசு\s+மானியம்|முத்ரா\s+கடன்)/giu;
  const unofficialChannel = /WhatsApp\s+now|DM\s+us|message\s+us|\+91-9X{4,}-\d{5}|@[a-z0-9._%+-]+@?(?:gmail|yahoo)\.com|\b(?:gmail|yahoo)\.com|வாட்ஸ்அப்/giu;
  const claims = Array.from(text.matchAll(agencyClaim));
  const channels = Array.from(text.matchAll(unofficialChannel));
  if (claims.length > 0 && channels.length > 0) {
    const claim = claims[0];
    const channel = channels[0];
    if (claim) record("impersonation", claim[0], claim.index ?? 0, (claim.index ?? 0) + claim[0].length, 34);
    if (channel) record("impersonation", channel[0], channel.index ?? 0, (channel.index ?? 0) + channel[0].length, 34);
  }

  const categories: CategoryResult[] = CATEGORY_ORDER.map((key) => ({
    key,
    score: Math.min(100, categoryPoints[key]),
    triggers: categoryTriggers[key],
  }));
  const active = categories.filter((category) => category.score > 0);
  const peak = active.reduce((highest, category) => Math.max(highest, category.score), 0);
  const weightTotal = active.reduce((total, category) => total + CATEGORY_WEIGHT[category.key], 0);
  const weightedMean = weightTotal === 0
    ? 0
    : active.reduce((total, category) => total + category.score * CATEGORY_WEIGHT[category.key], 0) / weightTotal;
  let score = active.length === 0
    ? 0
    : peak * 0.78 + weightedMean * 0.22 + Math.max(0, active.length - 1) * 5;

  const trustSignals: ScanResult["trustSignals"] = [];
  if (DISCLAIMER.test(text)) trustSignals.push("disclaimer");
  if (INFORMATIONAL.test(text)) trustSignals.push("informational");
  if (active.length === 0) trustSignals.push("no-pressure");
  const hasRiskyFee = categoryPoints.fees > 0;
  const hasRiskyLink = categoryPoints.links > 0;
  if (!hasRiskyFee && !hasRiskyLink && !categoryPoints.urgency) {
    if (DISCLAIMER.test(text)) score = Math.max(0, score - 20);
    else if (INFORMATIONAL.test(text)) score = Math.max(0, score - 12);
  }
  const riskScore = Math.max(0, Math.min(100, Math.round(score)));
  const signalCount = flags.length;
  const confidence = Math.max(
    28,
    Math.min(96, Math.round(44 + Math.min(30, text.trim().length / 15) + Math.min(22, signalCount * 5))),
  );

  return {
    riskScore,
    verdict: verdictForScore(riskScore),
    confidence,
    flags: flags.toSorted((left, right) => left.start - right.start || right.end - left.end),
    categories,
    links,
    trustSignals,
    language: detectLanguage(text),
  };
}