import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { LoanShieldApp } from "@/components/loan-shield/LoanShieldApp";

export const Route = createFileRoute("/")({
  validateSearch: z.object({ tab: z.string().default("scanner").catch("scanner") }),
  head: () => ({
    meta: [
      { title: "LoanShield — On-Device Fake-Loan Message & Link Checker" },
      { name: "description", content: "Check loan messages and suspicious links on your device with LoanShield, a transparent FIN07 educational safety prototype." },
      { property: "og:title", content: "LoanShield — On-Device Fake-Loan Checker" },
      { property: "og:description", content: "Check loan messages and suspicious links on your device. Your text stays local." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: LoanShieldApp,
});
