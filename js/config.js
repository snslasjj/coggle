/* COGGLE settings.
   Payments run through Stripe via the Netlify Functions in netlify/functions (checkout, subscription, portal, prices).
   Plan price IDs live in netlify/lib/stripe.mts; the Stripe secret key is the STRIPE_SECRET_KEY environment variable.
   billingPortalLink: Stripe's Customer Portal login page — used by "Manage subscription" when this browser has no
   remembered customer ID (e.g. a new device) or the direct portal session can't be opened. */
window.COGGLE_CONFIG = {
  billingPortalLink: 'https://billing.stripe.com/p/login/fZucN4blE39Eak0ahJafS00'
};
