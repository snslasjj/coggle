// Minimal Stripe REST helper shared by the COGGLE billing functions (no SDK needed).

// Stripe price IDs for each paid plan. Higher index = better plan.
export const PRICES: Record<string, string> = {
  plus: 'price_1UktlFBhkatw6GlIDzIxqwJP',
  pro: 'price_1UktldBhkatw6GlIBmvz7i8M',
}
export const PLAN_ORDER = ['free', 'plus', 'pro']
export const ACTIVE_STATUSES = ['active', 'trialing']

export const isCustomerId = (v: unknown): v is string => typeof v === 'string' && /^cus_[A-Za-z0-9]{6,}$/.test(v)
export const isSessionId = (v: unknown): v is string => typeof v === 'string' && /^cs_(test|live)_[A-Za-z0-9]{10,}$/.test(v)

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })

function flatten(obj: Record<string, unknown>, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue
    const key = prefix ? `${prefix}[${k}]` : k
    if (typeof v === 'object') flatten(v as Record<string, unknown>, key, out)
    else out.append(key, String(v))
  }
  return out
}

export class StripeError extends Error {
  status: number
  constructor(message: string, status: number) { super(message); this.status = status }
}

export async function stripe<T = any>(method: 'GET' | 'POST', path: string, params: Record<string, unknown> = {}): Promise<T> {
  const key = process.env.STRIPE_SECRET_KEY
  if (!key) throw new StripeError('Payments are not configured yet (missing Stripe key).', 503)
  const qs = flatten(params).toString()
  const url = 'https://api.stripe.com/v1' + path + (method === 'GET' && qs ? '?' + qs : '')
  const res = await fetch(url, {
    method,
    headers: {
      authorization: `Bearer ${key}`,
      ...(method === 'POST' ? { 'content-type': 'application/x-www-form-urlencoded' } : {}),
    },
    body: method === 'POST' ? qs : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new StripeError(data?.error?.message || `Stripe request failed (${res.status})`, res.status)
  return data as T
}

const planForPrice = (priceId: string) => Object.keys(PRICES).find(k => PRICES[k] === priceId)

/** Find the customer's best currently-active COGGLE subscription. */
export async function activePlan(customer: string) {
  const subs = await stripe('GET', '/subscriptions', { customer, status: 'all', limit: 20 })
  let best = { plan: 'free', status: 'none', subscription: null as string | null, item: null as string | null, renews: null as number | null, cancelAt: null as number | null }
  for (const s of subs.data || []) {
    if (!ACTIVE_STATUSES.includes(s.status)) continue
    for (const it of s.items?.data || []) {
      const plan = planForPrice(it.price?.id)
      if (plan && PLAN_ORDER.indexOf(plan) > PLAN_ORDER.indexOf(best.plan)) {
        best = {
          plan, status: s.status, subscription: s.id, item: it.id,
          renews: it.current_period_end ?? s.current_period_end ?? null,
          cancelAt: s.cancel_at_period_end ? (it.current_period_end ?? s.current_period_end ?? s.cancel_at ?? null) : (s.cancel_at ?? null),
        }
      }
    }
  }
  return best
}

export const isNoSuchCustomer = (e: unknown) => e instanceof StripeError && /no such customer/i.test(e.message)

export function errorResponse(e: unknown) {
  if (e instanceof StripeError) {
    if (e.status === 401 || e.status === 403) { console.error('Stripe auth error:', e.message); return json({ error: 'Payments are misconfigured — please try again later.' }, 503) }
    const status = e.status === 503 ? 503 : e.status === 404 ? 404 : 502
    return json({ error: e.message }, status)
  }
  console.error(e)
  return json({ error: 'Something went wrong talking to Stripe.' }, 500)
}
