import type { Metadata } from "next";

import PaymentsClient from "./payments-client";

export const metadata: Metadata = {
  title: "Payments — Petal & Lash Admin",
  description: "Live Bachs payments, fees and settlement.",
};

// The admin area is session-dependent and never part of the prerendered shell.
export const instant = false;

export default function PaymentsPage() {
  return <PaymentsClient />;
}
