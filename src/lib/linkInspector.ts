export type LinkFlag = "shortener" | "risky-tld" | "raw-ip" | "http" | "apk" | "impersonation";

export interface LinkInspection {
  input: string;
  defanged: string;
  valid: boolean;
  protocol: "HTTPS" | "HTTP" | "Unknown";
  host: string;
  subdomain: string;
  rootDomain: string;
  tld: string;
  isShortener: boolean;
  riskyTld: boolean;
  isIp: boolean;
  isApk: boolean;
  impersonationKeywords: string[];
  isOfficialLike: boolean;
  riskScore: number;
  flags: LinkFlag[];
}

const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "is.gd", "rb.gy", "cutt.ly"]);
const RISKY_TLDS = new Set(["xyz", "top", "tk", "ml", "click", "info", "vip", "buzz"]);
const BRAND_TERMS = ["rbi", "mudra", "sbi", "hdfc", "icici", "axis", "loan-approve", "instant-cash"];
const OFFICIAL_ROOTS = new Set([
  "rbi.org.in",
  "sbi.co.in",
  "hdfcbank.com",
  "icicibank.com",
  "axisbank.com",
  "mudra.org.in",
]);

function normalizedUrl(input: string): string {
  const clean = input.trim().replace(/^hxxps?:/i, (scheme) => scheme.toLowerCase().replace("hxxp", "http"));
  const unDefanged = clean.replace(/\[\.\]/g, ".");
  return /^https?:\/\//i.test(unDefanged) ? unDefanged : `https://${unDefanged.replace(/^www\./i, "www.")}`;
}

function registeredRoot(host: string): string {
  const labels = host.split(".").filter(Boolean);
  const count = labels.length;
  const suffix = labels.slice(-2).join(".");
  const useThreeLabels = ["co.in", "org.in", "gov.in"].includes(suffix) && count >= 3;
  return labels.slice(useThreeLabels ? -3 : -2).join(".");
}

export function defangUrl(input: string): string {
  const normalized = input
    .trim()
    .replace(/^hxxps:/i, "https:")
    .replace(/^hxxp:/i, "http:")
    .replace(/\[\.\]/g, ".");
  return normalized
    .replace(/^https:/i, "hxxps:")
    .replace(/^http:/i, "hxxp:")
    .replace(/\./g, "[.]");
}

export function extractUrls(text: string): Array<{ start: number; end: number; value: string }> {
  const matches: Array<{ start: number; end: number; value: string }> = [];
  const pattern = /(?:(?:https?|hxxps?):\/\/|www\.)[^\s<>"'`]+|\b(?:[a-z0-9-]+(?:\.|\[\.\]))+(?:com|org|net|in|xyz|top|tk|ml|click|info|vip|buzz|co)(?:\/[^\s<>"'`]*)?/gi;
  for (const match of text.matchAll(pattern)) {
    const raw = match[0];
    const start = match.index ?? 0;
    if (text[start - 1] === "@") continue;
    const value = raw.replace(/[),.!?;:]+$/g, "");
    if (value.length > 0) matches.push({ start, end: start + value.length, value });
  }
  return matches;
}

export function inspectLink(input: string): LinkInspection {
  const trimmed = input.trim();
  const normalized = normalizedUrl(trimmed);
  const defanged = defangUrl(trimmed);
  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    const rootDomain = registeredRoot(host);
    const labels = host.split(".").filter(Boolean);
    const rootLabels = rootDomain.split(".").length;
    const subdomain = labels.slice(0, Math.max(0, labels.length - rootLabels)).join(".");
    const tld = labels.at(-1) ?? "";
    const isShortener = SHORTENERS.has(host) || SHORTENERS.has(rootDomain);
    const riskyTld = RISKY_TLDS.has(tld);
    const isIp = /^(?:\d{1,3}\.){3}\d{1,3}$/.test(host) && host.split(".").every((part) => Number(part) <= 255);
    const isApk = /\.apk\b/i.test(parsed.pathname);
    const isOfficialLike = OFFICIAL_ROOTS.has(rootDomain);
    const impersonationKeywords = isOfficialLike
      ? []
      : BRAND_TERMS.filter((term) => host.includes(term));
    const flags: LinkFlag[] = [];
    if (isShortener) flags.push("shortener");
    if (riskyTld) flags.push("risky-tld");
    if (isIp) flags.push("raw-ip");
    if (parsed.protocol === "http:") flags.push("http");
    if (isApk) flags.push("apk");
    if (impersonationKeywords.length > 0) flags.push("impersonation");
    const points = [
      isShortener ? 58 : 0,
      riskyTld ? 38 : 0,
      isIp ? 72 : 0,
      parsed.protocol === "http:" ? 24 : 0,
      isApk ? 72 : 0,
      impersonationKeywords.length > 0 ? 54 : 0,
    ].reduce((total, point) => total + point, 0);
    return {
      input: trimmed,
      defanged,
      valid: true,
      protocol: parsed.protocol === "https:" ? "HTTPS" : parsed.protocol === "http:" ? "HTTP" : "Unknown",
      host,
      subdomain,
      rootDomain,
      tld,
      isShortener,
      riskyTld,
      isIp,
      isApk,
      impersonationKeywords,
      isOfficialLike,
      riskScore: Math.min(100, points),
      flags,
    };
  } catch {
    return {
      input: trimmed,
      defanged,
      valid: false,
      protocol: "Unknown",
      host: "",
      subdomain: "",
      rootDomain: "",
      tld: "",
      isShortener: false,
      riskyTld: false,
      isIp: false,
      isApk: false,
      impersonationKeywords: [],
      isOfficialLike: false,
      riskScore: 0,
      flags: [],
    };
  }
}