import { describe, expect, it } from "vitest";
import { BENCHMARK_CASES, SYNTHETIC_SAMPLES } from "@/data/syntheticSamples";
import { isRecentDuplicateScan } from "@/lib/history";
import { defangUrl, extractUrls, inspectLink } from "@/lib/linkInspector";
import { scanMessage } from "@/lib/loanScanner";

describe("LoanShield local scanner", () => {
  it("detects a defanged APK URL as high risk without changing its display form", () => {
    const apkCase = BENCHMARK_CASES.find((item) => item.id === "case-03");
    if (!apkCase) throw new Error("Synthetic APK benchmark case is missing.");

    const result = scanMessage(apkCase.text);
    const extracted = extractUrls(apkCase.text);

    expect(result.riskScore).toBeGreaterThanOrEqual(65);
    expect(result.verdict).toBe("high");
    expect(result.flags.some((flag) => flag.category === "links")).toBe(true);
    expect(result.links.some((link) => link.isApk)).toBe(true);
    expect(extracted.some((url) => url.value.includes("hxxp://") && url.value.includes("[.]"))).toBe(true);
    expect(defangUrl("hxxps://demo-loan[.]xyz/fake.apk")).toBe("hxxps://demo-loan[.]xyz/fake[.]apk");
    expect(inspectLink("hxxp://demo-loan[.]xyz/fake.apk").isApk).toBe(true);
  });

  it("meets the labeled metrics across all 12 synthetic cases", () => {
    const outcomes = BENCHMARK_CASES.map((item) => ({
      expected: item.expectedScam,
      predicted: scanMessage(item.text).riskScore >= 30,
    }));
    const truePositive = outcomes.filter((item) => item.expected && item.predicted).length;
    const trueNegative = outcomes.filter((item) => !item.expected && !item.predicted).length;
    const falsePositive = outcomes.filter((item) => !item.expected && item.predicted).length;
    const falseNegative = outcomes.filter((item) => item.expected && !item.predicted).length;

    expect(outcomes).toHaveLength(12);
    expect(truePositive + trueNegative).toBe(12);
    expect(truePositive / (truePositive + falsePositive)).toBe(1);
    expect(truePositive / (truePositive + falseNegative)).toBe(1);
    expect(falsePositive).toBe(0);
    expect(falseNegative).toBe(0);
  });

  it("reduces the score for an explicit Tamil OTP safety warning", () => {
    const tamilWarning = SYNTHETIC_SAMPLES.find((sample) => sample.id === "tamil-otp-warning");
    if (!tamilWarning) throw new Error("Synthetic Tamil safety sample is missing.");

    expect(scanMessage(tamilWarning.text).riskScore).toBeLessThan(19);
  });

  it("recognizes only exact scans repeated within three seconds as history duplicates", () => {
    const previous = { message: "same fictional loan text", savedAt: 10_000 };

    expect(isRecentDuplicateScan("same fictional loan text", previous, 12_999)).toBe(true);
    expect(isRecentDuplicateScan("same fictional loan text ", previous, 12_000)).toBe(false);
    expect(isRecentDuplicateScan("same fictional loan text", previous, 13_000)).toBe(false);
  });
});