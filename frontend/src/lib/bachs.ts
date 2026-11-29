import {
  loadBachs,
  type BachsCheckoutEvent,
  type BachsCheckoutHandle,
} from "@bachs/js";

export type { BachsCheckoutEvent };

/**
 * Open the Bachs overlay for a checkout session created by our API.
 *
 * The checkout URL carries its environment (sandbox or live), so the SDK's
 * allowed origin is derived from it rather than hard-coded. That keeps the same
 * client code working against both Bachs environments.
 */
export async function openBachsOverlay(
  checkoutUrl: string,
  onEvent: (event: BachsCheckoutEvent) => void
): Promise<BachsCheckoutHandle> {
  const baseUrl = new URL(checkoutUrl).origin;
  const bachs = await loadBachs({ baseUrl });

  // Safe to call more than once; it also updates the allowed origin if the
  // page was already loaded against the other environment.
  bachs.Initialize({ baseUrl });

  return bachs.Checkout.open({
    checkoutUrl,
    onEvent,
    options: {
      autoCloseOnComplete: true,
      showCloseButton: true,
    },
  });
}
