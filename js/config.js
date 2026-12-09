/* COGGLE settings.
   Payments: create two monthly Stripe Payment Links (Basic £1, Pro £5) and paste their URLs below.
   NOTE: plans are currently stored in the player's browser only. To stop people unlocking plans for free you
   need accounts + a server that checks Stripe (e.g. Supabase/Firebase + a Stripe webhook). */
window.COGGLE_CONFIG = {
  paymentLinks: { basic: '', pro: '' }
};
