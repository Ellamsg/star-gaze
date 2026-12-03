import type { Metadata } from "next";
import Link from "next/link";

import { EmptyState, PageHeader } from "@/components/admin/ui";

export const metadata: Metadata = {
  title: "Refunds — Petal & Lash Admin",
  description: "Refunds are handled from the live payments list.",
};

/**
 * Refunds are not wired to Bachs yet. The old page showed browser-only demo
 * data, which is worse than an honest empty state — real payments live on
 * /admin/payments, so send the owner there instead.
 */
export default function RefundsPage() {
  return (
    <div>
      <PageHeader
        eyebrow="The money"
        title="Refunds"
        accent="& reversals"
        description="Refunds are not connected to Bachs yet. Payment status and settlement live on the Payments page."
      />

      <EmptyState
        icon="refund"
        title="Refunds are coming later"
        body="Open a payment in the Payments list to check its status, receipt and settlement. Refund actions will appear here once they are wired to Bachs."
        action={
          <Link
            href="/admin/payments"
            className="inline-flex h-9 items-center gap-2 rounded-full border border-hairline/80 bg-white/[0.04] px-4 text-[13px] text-cream transition hover:border-white/20 hover:bg-white/[0.08]"
          >
            Go to payments
          </Link>
        }
      />
    </div>
  );
}
