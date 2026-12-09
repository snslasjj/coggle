// POST /api/checkout { plan: 'plus' | 'pro', customer?: 'cus_...' } -> { url } of a Stripe Checkout page
import { PRICES, activePlan, errorResponse, isCustomerId, isNoSuchCustomer, json, stripe } from '../lib/stripe.mts'

export default async (req: Request) => {
  let body: any = {}
  try { body = await req.json() } catch {}
  const plan = String(body.plan || '')
  const price = PRICES[plan]
  if (!price) return json({ error: 'Unknown plan.' }, 400)
  let customer: string | undefined = isCustomerId(body.customer) ? body.customer : undefined
  const origin = new URL(req.url).origin

  try {
    // Already subscribed? Don't start a second subscription — switch plans in the Customer Portal instead.
    if (customer) {
      const current = await activePlan(customer).catch(() => null)
      if (current && current.plan !== 'free') return json({ manage: true, plan: current.plan })
    }
    const create = () => stripe('POST', '/checkout/sessions', {
      mode: 'subscription',
      line_items: [{ price, quantity: 1 }],
      customer,
      allow_promotion_codes: true,
      metadata: { plan },
      subscription_data: { metadata: { plan, app: 'coggle' } },
      success_url: `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/?checkout=cancel`,
    })
    let session
    try { session = await create() } catch (e) {
      // The remembered customer no longer exists in Stripe (deleted, or test vs live mode) — start fresh.
      if (!customer || !isNoSuchCustomer(e)) throw e
      customer = undefined
      session = await create()
    }
    return json({ url: session.url })
  } catch (e) {
    return errorResponse(e)
  }
}

export const config = { path: '/api/checkout', method: 'POST' }
