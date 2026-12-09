// GET /api/subscription?customer=cus_...   -> is this customer's subscription still active?
// GET /api/subscription?session_id=cs_...  -> same, straight after Checkout (also returns the customer ID to remember)
import { activePlan, errorResponse, isCustomerId, isNoSuchCustomer, json, stripe, isSessionId } from '../lib/stripe.mts'

export default async (req: Request) => {
  const q = new URL(req.url).searchParams
  let customer = q.get('customer')
  const sessionId = q.get('session_id')

  try {
    if (isSessionId(sessionId)) {
      const session = await stripe('GET', `/checkout/sessions/${sessionId}`)
      if (session.mode !== 'subscription' || session.status !== 'complete' || !session.customer) {
        return json({ error: 'Checkout is not complete yet.' }, 409)
      }
      customer = typeof session.customer === 'string' ? session.customer : session.customer.id
    }
    if (!isCustomerId(customer)) return json({ error: 'Missing or invalid customer.' }, 400)

    const result = await activePlan(customer)
    return json({ customer, plan: result.plan, status: result.status, renews: result.renews, cancelAt: result.cancelAt })
  } catch (e) {
    // An unknown/deleted customer simply has no plan.
    if (((e as any)?.status === 404 || isNoSuchCustomer(e)) && isCustomerId(customer) && !sessionId) return json({ customer, plan: 'free', status: 'none', unknownCustomer: true })
    return errorResponse(e)
  }
}

export const config = { path: '/api/subscription', method: 'GET' }
