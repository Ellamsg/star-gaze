import type { Metadata } from "next";

import { PrivacyClient } from "./privacy-client";

export const metadata: Metadata = {
  title: "Privacy policy — Stargaze",
  description:
    "How Stargaze collects, uses and protects the details you share when you book nails or lashes online.",
};

export default function PrivacyPage() {
  return <PrivacyClient />;
}
