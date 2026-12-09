// POST /api/portal { customer: 'cus_...', plan?: 'plus' | 'pro' } -> { url } of the Stripe Customer Portal.
// With `plan`, it tries to open the portal straight on a "confirm plan change" page for that plan.
import { PRICES, activePlan, errorResponse, isCustomerId, json, stripe } from '../lib/stripe.mts'

export default async (req: Request) => {
  let body: any = {}
  try { body = await req.json() } catch {}
  if (!isCustomerId(body.customer)) return json({ error: 'No subscription found in this browser.' }, 400)
  const customer: string = body.customer
  const return_url = new URL(req.url).origin + '/?portal=return'

  try {
    const target = PRICES[String(body.plan || '')]
    if (target) {
      const current = await activePlan(customer).catch(() => null)
      if (current?.subscription && current.item) {
        try {
          const s = await stripe('POST', '/billing_portal/sessions', {
            customer, return_url,
            flow_data: {
              type: 'subscription_update_confirm',
              subscription_update_confirm: { subscription: current.subscription, items: [{ id: current.item, price: target, quantity: 1 }] },
              after_completion: { type: 'redirect', redirect: { return_url } },
            },
          })
          return json({ url: s.url })
        } catch (e) {
          // Plan switching isn't enabled in the portal settings — fall back to the normal portal page.
          console.warn('Plan-change portal flow unavailable:', (e as Error).message)
        }
      }
    }
    const s = await stripe('POST', '/billing_portal/sessions', { customer, return_url })
    return json({ url: s.url })
  } catch (e) {
    return errorResponse(e)
  }
}

export const config = { path: '/api/portal', method: 'POST' }
