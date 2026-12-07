import type { Metadata } from "next";

import { TermsClient } from "./terms-client";

export const metadata: Metadata = {
  title: "Terms and conditions — Stargaze",
  description:
    "The terms that apply when you book nails or lashes online with Stargaze, including payment, changes, late arrivals and refunds.",
};

export default function TermsPage() {
  return <TermsClient />;
}
