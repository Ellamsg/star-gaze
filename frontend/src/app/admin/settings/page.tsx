import type { Metadata } from "next";

import SettingsClient from "./settings-client";

export const metadata: Metadata = {
  title: "Settings — Petal & Lash Admin",
  description: "Studio profile, password and notification preferences.",
};

// The admin area is session-dependent and never part of the prerendered shell.
export const instant = false;

export default function SettingsPage() {
  return <SettingsClient />;
}
