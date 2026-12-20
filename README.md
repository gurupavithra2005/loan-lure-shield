# Loan Lure Shield

Build a polished, production-grade, hackathon-winning web application called **"LoanShield"** (tagline: *On-Device Fake-Loan Message & Link Checker*), designed specifically for **HACKDAY 2.0 — Problem Statement FIN07: Regional-Language Fake-Loan Message and Link Checker (On-Device)**.



### 1. Core Architecture & Privacy Rules (CRITICAL)

- **100% Client-Side / On-Device Processing:** All message parsing, scoring, link inspection, and history storage MUST run completely locally in the browser using TypeScript/React. Do NOT call any external APIs, LLMs, or backend servers for message scanning.

- **Zero Link Opening:** NEVER render extracted URLs from pasted messages as clickable `<a href>` tags, NEVER fetch/preview them, and NEVER auto-redirect. Always **defang** URLs visually (e.g., `hxxps://bit[.]ly/xyz`).

- **Synthetic Data Only:** Include clear, tasteful badges showing `"PS ID: FIN07"`, `"100% ON-DEVICE"`, and `"0 bytes sent to server"`. Add a footer disclaimer that this is an educational safety prototype using synthetic sample data, not legal/financial advice, and not affiliated with any bank or government agency.



### 2. Design & UX Direction

- Clean, trustworthy **FinTech-for-Social-Good** aesthetic: crisp white/soft-slate background, deep navy/slate typography, subtle borders, generous spacing, high readability, and mobile-first responsiveness (also looks sharp on desktop demo screens).

- Semantic risk colors:

  - **Safe / Low Risk (0–29):** Emerald Green

  - **Suspicious / Verify Carefully (30–59):** Amber Orange

  - **High Risk / Likely Scam (60–100):** Crimson Red

- Include a persistent top navigation header with the **LoanShield** logo, live privacy pill (`On-Device Only • Local Engine`), and a prominent **Language Switcher**: **English | தமிழ் (Tamil) | Tanglish**. Switching the language must immediately translate the UI labels, verdict titles, explanations, red-flag descriptions, and safe next steps.



### 3. Complete Client-Side Detection Engine (`src/lib/loanScanner.ts`)

Build a transparent, well-weighted deterministic rule & pattern engine that analyzes pasted text across **English, Tamil (தமிழ்), and Tanglish** simultaneously and computes:

1. **Overall Risk Score (0–100)** & **Verdict** (`Likely Safe`, `Suspicious — Verify First`, `High Risk — Likely Fake Loan`).

2. **Confidence Level** (based on signal density & text length).

3. **7 Weighted Risk Categories** (each with its own score 0–100, matched triggers, and plain-language explanation):

   - **Urgency & Pressure Tactics:** "offer expires today", "apply within 5 mins", "final notice", "last chance", "udane", "indru mattum", "avasarama", "உடனே", "இன்று மட்டும்", "கடைசி வாய்ப்பு".

   - **Upfront / Hidden Fees:** "processing fee", "pay GST first", "insurance deposit", "registration charge", "refundable fee", "advance amount", "munpanam", "fee pay pannunga", "முன்பணம்", "செயலாக்கக் கட்டணம்", "பணம் அனுப்புங்கள்".

   - **Suspicious / Malicious Links:** URL shorteners (`bit.ly`, `tinyurl`, `t.co`, `is.gd`, `rb.gy`, `cutt.ly`), raw IP URLs, risky TLDs (`.xyz`, `.top`, `.tk`, `.ml`, `.click`, `.info`, `.vip`, `.buzz`), insecure `http://`, `.apk` file download links, spoofed/typosquatted keywords (`rbi`, `mudra`, `sbi`, `hdfc`, `icici`, `axis`, `loan-approve`, `instant-cash`) combined with non-official domains.

   - **Sensitive Data / Credential Requests:** "OTP", "UPI PIN", "CVV", "ATM PIN", "password", "Aadhaar photo on WhatsApp", "PAN on WhatsApp", "AnyDesk", "TeamViewer", "screen share", "OTP sollunga", "PIN அனுப்பவும்".

   - **Unrealistic Loan Promises:** "0% interest", "no CIBIL check", "guaranteed approval", "no documents required", "instant ₹5 lakh", "without verification", "உறுதியான கடன்", "ஆவணங்கள் தேவையில்லை", "CIBIL தேவையில்லை", "vatti illa".

   - **Impersonation & Unofficial Channels:** Claims to be RBI, PM Mudra, Government Subsidy, or major banks while using personal WhatsApp numbers, generic contact phrases ("WhatsApp now", "DM us"), or free email domains (`@gmail.com`, `@yahoo.com`).

   - **Harassment / Permission Abuse Signals:** "allow contacts access", "gallery permission", "auto debit without consent", "contacts-ku send pannuvom".

4. **Legitimacy / Trust Signals (Score Dampeners):** Detect positive/neutral phrasing like official warning disclaimers ("never share OTP"), informational-only language with no links or fee requests, and no urgency pressure.

5. **Inline Phrase Highlighting:** Return exact character spans/matched phrases so the UI highlights risky words/links directly inside the user's pasted message with color-coded badges. Clicking or hovering a highlighted phrase shows *why* it was flagged in the selected language.



### 4. Key Views & Features (Use Clean Tabs)

1. **Scanner (Default Home View):**

   - Large, clean textarea for pasting any SMS/WhatsApp/Telegram loan message, with Paste, Clear, and **Analyze Locally** buttons (plus a character count and live language detection indicator: English / Tamil / Tanglish / Mixed).

   - **One-Click Synthetic Demo Chips** right below the textarea so judges can test immediately (6 realistic fictional samples: *Fake Instant ₹5L Loan SMS*, *Upfront Fee WhatsApp Trap*, *Malicious `.apk` Loan Link*, *Tanglish Urgent Loan Scam*, *Tamil Fake Mudra Loan*, *Normal Bank Info Alert (Low Risk)*).

   - **Rich Verdict Results Dashboard:**

     - Animated circular **Risk Score Gauge (0–100)** + clear verdict banner + plain-language **"Why this verdict?"** summary (simple enough for first-time smartphone users).

     - **"Read Verdict Aloud" button** using browser `window.speechSynthesis` (gracefully handles missing regional voices with a friendly toast).

     - **Highlighted Message Inspector:** Displays the pasted message with all flagged phrases & defanged URLs highlighted and explained.

     - **Category Breakdown Bars:** Horizontal progress bars showing scores across all 7 risk categories with expandable trigger lists.

     - **Safe Next Steps Checklist:** Interactive checkable steps tailored to the verdict (e.g., *Do not click the link*, *Never share OTP/UPI PIN*, *Do not pay upfront fees*, *Block & report sender*). Mention official reference channels as plain text / informational reference: **National Cyber Crime Helpline `1930`**, `cybercrime.gov.in`, and **RBI Sachet** (`sachet.rbi.org.in`).

     - **Share Family Warning Card:** Generates a simple, ready-to-copy warning alert (in English, Tamil, or Tanglish) that users can paste into family WhatsApp groups, plus a **Copy Report** and **Download `.txt` Summary** button.

2. **Link Inspector Tab:**

   - Standalone safe URL inspector where users can paste any suspicious link.

   - Displays **defanged URL**, protocol check (`HTTP` vs `HTTPS`), domain breakdown, TLD risk, shortener detection, `.apk` detection, impersonation keyword check, and a clear `"DO NOT OPEN"` warning banner. Zero fetching, zero clickable links.

3. **Sample Library Tab:**

   - A curated gallery of 8 clearly labeled **synthetic/fictional** loan messages (English, Tamil, Tanglish) covering scams AND legitimate informational alerts, with category tags and a `"Load in Scanner"` button.

4. **Test Bench / Accuracy Tab (Hackathon Judge Wow Factor):**

   - Runs the on-device scanner against a built-in labeled dataset of **12 synthetic test messages** (6+ scam, 4+ legitimate/neutral, 2 borderline) right in the browser!

   - Displays real computed **Accuracy, Precision, Recall, False Positives, False Negatives**, a **2×2 Confusion Matrix**, average **scan latency (in ms)**, and a table showing each test case's Expected vs. Predicted verdict with a button to inspect any case in the Scanner.

5. **Local History & Privacy Tab:**

   - Stores recent scans in `localStorage` with a privacy toggle: **"Save score & summary only (don't store message text)"**.

   - Includes a **Clear All On-Device Data** button.

   - Shows a simple visual **"On-Device Data Flow"** diagram (User Text → Local Browser Engine → Verdict; zero arrow to Internet/Server) and a concise **FIN07 Transparency & Limitations** section explaining what rule-based checking catches well and why users should always verify with official banks.



### 5. Technical Quality & Polish

- Use React + TypeScript + Tailwind CSS + Lucide icons + Recharts (for subtle category bar visuals if helpful, or clean custom SVG gauge/bars).

- Keep the codebase cleanly modularized: `src/lib/loanScanner.ts`, `src/lib/linkInspector.ts`, `src/data/syntheticSamples.ts`, `src/data/translations.ts`.

- Ensure **zero TypeScript errors**, **zero console errors**, smooth transitions, accessible contrast ratios, and instant client-side response (<10ms per scan).

- Seed 0 unverified real phone numbers or real scammer links—use strictly fictional domains like `instant-loan-offer[.]xyz`, `mudra-approve-fast[.]tk`, `example-bank[.]com`, and placeholder numbers like `+91-9XXXX-00000`.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://loan-lure-shield.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/4f849a0b-2973-4d84-99ca-6fa9d7dd7251).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
