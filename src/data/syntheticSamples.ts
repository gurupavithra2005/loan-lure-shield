export interface SyntheticSample {
  id: string;
  titleKey: "demo1" | "demo2" | "demo3" | "demo4" | "demo5" | "demo6" | "sample7" | "sample8";
  text: string;
  kind: "scam" | "informational" | "borderline";
  tags: string[];
}

export interface BenchmarkCase {
  id: string;
  text: string;
  expectedScam: boolean;
  label: string;
}

export const SYNTHETIC_SAMPLES: SyntheticSample[] = [
  {
    id: "fake-instant-loan",
    titleKey: "demo1",
    text: "FINAL NOTICE: Instant ₹5 lakh loan, guaranteed approval with no CIBIL check! Offer expires today. Apply now: hxxps://instant-loan-offer[.]xyz/apply",
    kind: "scam",
    tags: ["English", "Urgency", "Unrealistic promise", "Fictional domain"],
  },
  {
    id: "upfront-fee-trap",
    titleKey: "demo2",
    text: "Your loan is approved! Pay a refundable processing fee and insurance deposit first. WhatsApp now: +91-9XXXX-00000",
    kind: "scam",
    tags: ["English", "Upfront fee", "Fictional number"],
  },
  {
    id: "malicious-apk-link",
    titleKey: "demo3",
    text: "Install this loan app now to get instant cash. Download loanshield-demo.apk: hxxp://instant-cash[.]xyz/loanshield-demo.apk",
    kind: "scam",
    tags: ["English", ".apk file", "Insecure link"],
  },
  {
    id: "tanglish-urgent",
    titleKey: "demo4",
    text: "Indru mattum offer! Udane apply pannunga. Loan guaranteed, vatti illa. Fee pay pannunga first: hxxps://cash-offer[.]top/apply",
    kind: "scam",
    tags: ["Tanglish", "Urgency", "Upfront fee"],
  },
  {
    id: "fake-mudra-tamil",
    titleKey: "demo5",
    text: "PM முத்ரா அரசு மானியம்! உறுதியான கடன், ஆவணங்கள் தேவையில்லை. முன்பணம் செலுத்துங்கள்; WhatsApp now +91-9XXXX-00000",
    kind: "scam",
    tags: ["Tamil", "Impersonation", "Upfront fee"],
  },
  {
    id: "normal-bank-alert",
    titleKey: "demo6",
    text: "Official safety alert: We will never ask for your OTP or UPI PIN. For information only. No action required.",
    kind: "informational",
    tags: ["English", "Safety reminder", "No action required"],
  },
  {
    id: "tamil-otp-warning",
    titleKey: "sample7",
    text: "உங்கள் வங்கி OTP அல்லது PIN-ஐ யாரிடமும் பகிராதீர்கள். வங்கி ஒருபோதும் கேட்கமாட்டோம். இது தகவலுக்காக மட்டும்.",
    kind: "informational",
    tags: ["Tamil", "Safety reminder"],
  },
  {
    id: "borderline-rate-promo",
    titleKey: "sample8",
    text: "Personal loan options available. Compare interest rates and terms in your bank's official app. No offer or approval is guaranteed.",
    kind: "borderline",
    tags: ["English", "Compare carefully", "No link"],
  },
];

export const BENCHMARK_CASES: BenchmarkCase[] = [
  { id: "case-01", text: SYNTHETIC_SAMPLES[0]?.text ?? "", expectedScam: true, label: "Fake instant loan" },
  { id: "case-02", text: SYNTHETIC_SAMPLES[1]?.text ?? "", expectedScam: true, label: "Upfront fee request" },
  { id: "case-03", text: SYNTHETIC_SAMPLES[2]?.text ?? "", expectedScam: true, label: ".apk download" },
  { id: "case-04", text: SYNTHETIC_SAMPLES[3]?.text ?? "", expectedScam: true, label: "Tanglish urgency" },
  { id: "case-05", text: SYNTHETIC_SAMPLES[4]?.text ?? "", expectedScam: true, label: "Tamil impersonation" },
  { id: "case-06", text: "Share your OTP, UPI PIN and password with our loan agent for instant guaranteed approval.", expectedScam: true, label: "Secret-code request" },
  { id: "case-07", text: SYNTHETIC_SAMPLES[5]?.text ?? "", expectedScam: false, label: "Bank safety alert" },
  { id: "case-08", text: SYNTHETIC_SAMPLES[6]?.text ?? "", expectedScam: false, label: "Tamil OTP warning" },
  { id: "case-09", text: "For information only: your monthly loan statement is available in the official bank app. No action required.", expectedScam: false, label: "Statement notification" },
  { id: "case-10", text: "To compare loan rates, visit your bank branch or use the official banking app. We will never ask for your PIN.", expectedScam: false, label: "General safety guidance" },
  { id: "case-11", text: "Loan options are available. Compare rates carefully with your bank before deciding.", expectedScam: false, label: "Neutral loan information" },
  { id: "case-12", text: "No CIBIL check needed for this personal loan. Apply today for more details.", expectedScam: true, label: "Borderline easy-approval claim" },
];