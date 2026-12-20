import { useEffect, useState } from "react";
import { ArrowDownToLine, ArrowUpRight, CheckCircle2, CircleHelp, ExternalLink, ShieldAlert, ShieldCheck } from "lucide-react";
import { translate, type AppLanguage, type TranslationKey } from "@/data/translations";
import { BENCHMARK_CASES, SYNTHETIC_SAMPLES, type BenchmarkCase, type SyntheticSample } from "@/data/syntheticSamples";
import { defangUrl, inspectLink, type LinkInspection } from "@/lib/linkInspector";
import { scanMessage } from "@/lib/loanScanner";

const CATEGORY_KEYS: Record<string, TranslationKey> = {
  "Urgency": "catUrgency", "Upfront fee": "catFees", "Insecure link": "catLinks", "Fictional domain": "catLinks", ".apk file": "apk",
  "Impersonation": "catImpersonation", "Safety reminder": "whyDisclaimer", "No action required": "whyInformation", "Compare carefully": "catPromises", "No link": "catLinks",
};

interface SharedProps {
  language: AppLanguage;
}

export interface HistoryRecord {
  id: string;
  riskScore: number;
  verdict: "safe" | "suspicious" | "high";
  confidence: number;
  summary: string;
  createdAt: string;
  message?: string;
}

export function LinkInspectorView({ language }: SharedProps) {
  const [input, setInput] = useState("");
  const [inspection, setInspection] = useState<LinkInspection | null>(null);
  const t = (key: TranslationKey) => translate(language, key);
  const inspect = () => {
    if (!input.trim()) return;
    setInspection(inspectLink(input));
  };
  const details: Array<[TranslationKey, string]> = inspection ? [
    ["protocol", inspection.protocol], ["domain", inspection.host || t("none")], ["subdomain", inspection.subdomain || t("none")],
    ["rootDomain", inspection.rootDomain || t("none")], ["tld", inspection.tld || t("none")], ["shortener", t(inspection.isShortener ? "yes" : "no")],
    ["riskTld", t(inspection.riskyTld ? "yes" : "no")], ["rawIp", t(inspection.isIp ? "yes" : "no")], ["apk", t(inspection.isApk ? "yes" : "no")],
    ["impersonation", inspection.impersonationKeywords.length > 0 ? inspection.impersonationKeywords.join(", ") : t("noImpersonation")],
    ["officialLike", t(inspection.isOfficialLike ? "yes" : "no")],
  ] : [];

  return (
    <div className="view-stack">
      <section className="page-intro"><span className="eyebrow">{t("inspector")} · FIN07</span><h1>{t("linkTitle")}</h1><p>{t("linkIntro")}</p></section>
      <section className="panel inspector-panel">
        <label className="field-label" htmlFor="link-inspector-input">{t("linkInput")}</label>
        <div className="inspector-entry">
          <input id="link-inspector-input" className="text-input mono-input" value={input} onChange={(event) => { setInput(event.target.value); setInspection(null); }} placeholder={t("linkPlaceholder")} autoComplete="off" />
          <button type="button" className="button button-primary" onClick={inspect}><ShieldAlert size={16} aria-hidden="true" />{t("inspect")}</button>
        </div>
        <div className="privacy-inline"><ShieldCheck size={15} aria-hidden="true" /> {t("bytesSent")}</div>
      </section>
      {inspection && (
        <section className="panel link-result-panel" aria-live="polite">
          <div className="do-not-open"><ShieldAlert size={19} aria-hidden="true" /><strong>{t("doNotOpen")}</strong></div>
          <div className="defanged-box"><span className="eyebrow">{t("domain")}</span><code>{inspection.defanged || defangUrl(input)}</code></div>
          {!inspection.valid && <p className="muted-copy">{t("linkUnknown")}</p>}
          <div className="link-facts">
            {details.map(([label, value]) => <div className="link-fact" key={label}><span>{t(label)}</span><strong>{value}</strong></div>)}
            <div className="link-fact"><span>{t("linkRisk")}</span><strong className={inspection.riskScore >= 60 ? "risk-number-high" : inspection.riskScore >= 30 ? "risk-number-warn" : "risk-number-safe"}>{inspection.riskScore}/100</strong></div>
          </div>
          <div className={`link-note ${inspection.riskScore >= 30 ? "link-note-warn" : ""}`}>
            {inspection.flags.length > 0 ? inspection.flags.map((flag) => <span className="trigger-chip" key={flag}>{flag === "shortener" ? t("shortener") : flag === "risky-tld" ? t("riskTld") : flag === "raw-ip" ? t("rawIp") : flag === "http" ? "HTTP" : flag === "apk" ? t("apk") : t("impersonation")}</span>) : t("linkNormal")}
          </div>
          <p className="muted-copy">{t("linkSafeNote")}</p>
        </section>
      )}
    </div>
  );
}

function sampleKindLabel(language: AppLanguage, kind: SyntheticSample["kind"]): string {
  return translate(language, kind === "informational" ? "tagInfo" : kind === "borderline" ? "tagBorderline" : "tagScam");
}

export function SampleLibraryView({ language, onLoad }: SharedProps & { onLoad: (text: string) => void }) {
  const t = (key: TranslationKey) => translate(language, key);
  return (
    <div className="view-stack">
      <section className="page-intro"><span className="eyebrow">{t("library")} · 08 EXAMPLES</span><h1>{t("libraryTitle")}</h1><p>{t("libraryIntro")}</p></section>
      <div className="sample-grid">
        {SYNTHETIC_SAMPLES.map((sample) => (
          <article className="panel sample-card" key={sample.id}>
            <div className="sample-card-top"><span className={`sample-kind kind-${sample.kind}`}>{sampleKindLabel(language, sample.kind)}</span><span className="sample-fictional">{t("synthetic")}</span></div>
            <h2>{t(sample.titleKey)}</h2>
            <p className="sample-preview">{sample.text}</p>
            <div className="sample-tag-list">
              {sample.tags.map((tag) => <span className="sample-tag" key={tag}>{CATEGORY_KEYS[tag] ? t(CATEGORY_KEYS[tag]) : tag}</span>)}
            </div>
            <button type="button" className="button button-secondary sample-load" onClick={() => onLoad(sample.text)}><ArrowDownToLine size={15} aria-hidden="true" />{t("loadScanner")}</button>
          </article>
        ))}
      </div>
    </div>
  );
}

interface EvaluatedCase {
  item: BenchmarkCase;
  score: number;
  predictedScam: boolean;
}

interface BenchReport {
  cases: EvaluatedCase[];
  latency: number;
}

function percent(numerator: number, denominator: number): string {
  return `${Math.round((numerator / Math.max(1, denominator)) * 100)}%`;
}

function calculateMetrics(cases: EvaluatedCase[]) {
  const truePositive = cases.filter((item) => item.item.expectedScam && item.predictedScam).length;
  const trueNegative = cases.filter((item) => !item.item.expectedScam && !item.predictedScam).length;
  const falsePositive = cases.filter((item) => !item.item.expectedScam && item.predictedScam).length;
  const falseNegative = cases.filter((item) => item.item.expectedScam && !item.predictedScam).length;
  const count = Math.max(1, cases.length);
  return {
    accuracy: percent(truePositive + trueNegative, count),
    precision: percent(truePositive, truePositive + falsePositive),
    recall: percent(truePositive, truePositive + falseNegative),
    falsePositive,
    falseNegative,
    truePositive,
    trueNegative,
  };
}

export function TestBenchView({ language, onInspect }: SharedProps & { onInspect: (text: string) => void }) {
  const [report, setReport] = useState<BenchReport>({ cases: [], latency: 0 });
  const t = (key: TranslationKey) => translate(language, key);

  useEffect(() => {
    const start = performance.now();
    const cases = BENCHMARK_CASES.map((item) => {
      const result = scanMessage(item.text);
      return { item, score: result.riskScore, predictedScam: result.riskScore >= 30 };
    });
    const duration = performance.now() - start;
    setReport({ cases, latency: cases.length ? duration / cases.length : 0 });
  }, []);

  const metrics = calculateMetrics(report.cases);
  const statCards: Array<[TranslationKey, string]> = [
    ["accuracy", metrics.accuracy], ["precision", metrics.precision], ["recall", metrics.recall],
    ["falsePositives", String(metrics.falsePositive)], ["falseNegatives", String(metrics.falseNegative)], ["latency", `${report.latency.toFixed(2)} ms`],
  ];
  return (
    <div className="view-stack">
      <section className="page-intro"><span className="eyebrow">{t("testBench")} · LOCAL ENGINE</span><h1>{t("testTitle")}</h1><p>{t("testIntro")}</p></section>
      <div className="bench-badges"><span><CircleHelp size={15} aria-hidden="true" />{t("testCount")}</span><span><ShieldCheck size={15} aria-hidden="true" />{t("onDevice")}</span></div>
      <section className="bench-metrics">
        {statCards.map(([label, value]) => <article className="panel metric-card" key={label}><span>{t(label)}</span><strong>{value}</strong></article>)}
      </section>
      <section className="panel matrix-panel">
        <div className="section-heading"><div><div className="eyebrow">12 CASES</div><h2>{t("matrix")}</h2></div></div>
        <div className="matrix-grid">
          <span />
          <strong>{t("predictedScam")}</strong>
          <strong>{t("predictedOther")}</strong>
          <strong>{t("actualScam")}</strong>
          <span className="matrix-cell matrix-good"><small>TP</small><b>{metrics.truePositive}</b></span>
          <span className="matrix-cell matrix-bad"><small>FN</small><b>{metrics.falseNegative}</b></span>
          <strong>{t("actualOther")}</strong>
          <span className="matrix-cell matrix-bad"><small>FP</small><b>{metrics.falsePositive}</b></span>
          <span className="matrix-cell matrix-good"><small>TN</small><b>{metrics.trueNegative}</b></span>
        </div>
      </section>
      <section className="panel benchmark-table-panel">
        <div className="section-heading"><div><div className="eyebrow">12 FICTIONAL MESSAGES</div><h2>{t("expected")} vs. {t("predicted")}</h2></div></div>
        <div className="table-scroll"><table className="benchmark-table"><thead><tr><th>Case</th><th>{t("expected")}</th><th>{t("predicted")}</th><th>{t("riskScore")}</th><th /></tr></thead>
          <tbody>{report.cases.map(({ item, score, predictedScam }) => (
            <tr key={item.id}>
              <td><strong>{item.label}</strong><small>{item.id.toUpperCase()}</small></td>
              <td><span className={`table-pill ${item.expectedScam ? "pill-scam" : "pill-safe"}`}>{item.expectedScam ? t("tagScam") : t("tagInfo")}</span></td>
              <td><span className={`table-pill ${predictedScam ? "pill-scam" : "pill-safe"}`}>{predictedScam ? t("pass") : t("fail")}</span></td>
              <td>{score}/100</td>
              <td><button type="button" className="text-button" onClick={() => onInspect(item.text)}>{t("inspectCase")} <ArrowUpRight size={14} aria-hidden="true" /></button></td>
            </tr>
          ))}</tbody></table></div>
        <p className="muted-copy benchmark-disclaimer">{t("limitText")}</p>
      </section>
    </div>
  );
}

function historyVerdict(language: AppLanguage, verdict: HistoryRecord["verdict"]): string {
  return translate(language, verdict === "high" ? "highVerdict" : verdict === "suspicious" ? "suspiciousVerdict" : "safeVerdict");
}

export function HistoryView({ language, history, summaryOnly, onPrivacyChange, onClear, onDelete, onLoad }: SharedProps & {
  history: HistoryRecord[];
  summaryOnly: boolean;
  onPrivacyChange: (enabled: boolean) => void;
  onClear: () => void;
  onDelete: (id: string) => void;
  onLoad: (text: string) => void;
}) {
  const t = (key: TranslationKey) => translate(language, key);
  return (
    <div className="view-stack">
      <section className="page-intro"><span className="eyebrow">{t("history")} · LOCAL STORAGE</span><h1>{t("historyTitle")}</h1><p>{t("historyIntro")}</p></section>
      <section className="panel privacy-settings-panel">
        <label className="privacy-toggle">
          <input type="checkbox" checked={summaryOnly} onChange={(event) => onPrivacyChange(event.target.checked)} />
          <span className="custom-check"><CheckCircle2 size={13} aria-hidden="true" /></span>
          <span><strong>{t("saveSummary")}</strong><small>{summaryOnly ? t("scoreOnly") : t("fullText")}</small></span>
        </label>
        <button type="button" className="button button-danger-outline" onClick={onClear}><ShieldAlert size={15} aria-hidden="true" />{t("clearData")}</button>
      </section>
      <section className="panel history-panel">
        <div className="section-heading"><div><div className="eyebrow">{t("saved")}</div><h2>{t("history")}</h2></div><span className="subtle-counter">{history.length} / 12</span></div>
        {history.length === 0 ? <p className="empty-history">{t("noScans")}</p> : (
          <div className="history-list">
            {history.map((item) => (
              <article className="history-item" key={item.id}>
                <span className={`history-score ${item.verdict === "high" ? "risk-high" : item.verdict === "suspicious" ? "risk-suspicious" : "risk-safe"}`}>{item.riskScore}</span>
                <div className="history-item-info"><strong>{historyVerdict(language, item.verdict)}</strong><small>{item.summary}</small><small>{new Date(item.createdAt).toLocaleString(language === "ta" ? "ta-IN" : language === "tanglish" ? "en-IN" : "en-US")}</small></div>
                {item.message && <button type="button" className="text-button" onClick={() => onLoad(item.message ?? "")}>{t("loadScanner")}</button>}
                <button type="button" className="icon-button" onClick={() => onDelete(item.id)} aria-label={t("delete")}>×</button>
              </article>
            ))}
          </div>
        )}
      </section>
      <section className="panel data-flow-panel">
        <div className="section-heading"><div><div className="eyebrow">100% ON-DEVICE</div><h2>{t("dataFlow")}</h2></div><ShieldCheck size={19} aria-hidden="true" /></div>
        <div className="flow-row"><div className="flow-node"><span>01</span><strong>{t("userText")}</strong><small>{summaryOnly ? t("scoreOnly") : t("storedLocally")}</small></div><ArrowUpRight className="flow-arrow" size={17} aria-hidden="true" /><div className="flow-node flow-engine"><span>02</span><strong>{t("localEngine")}</strong><small>Rule patterns · no server</small></div><ArrowUpRight className="flow-arrow" size={17} aria-hidden="true" /><div className="flow-node"><span>03</span><strong>{t("verdict")}</strong><small>{t("saved")}</small></div></div>
        <div className="flow-blocked"><ExternalLink size={16} aria-hidden="true" /><strong>{t("internet")}</strong><span>{t("zeroArrow")}</span></div>
      </section>
      <section className="panel transparency-panel"><div className="eyebrow">FIN07 · PROTOTYPE NOTES</div><h2>{t("transparency")}</h2><p>{t("limitText")}</p><p className="official-reference">{t("stepOfficial")}</p></section>
    </div>
  );
}