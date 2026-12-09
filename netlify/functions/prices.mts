// GET /api/prices -> the live price of each plan from Stripe, formatted for display, e.g. { plus: "£1/month" }
import { PRICES, json, stripe } from '../lib/stripe.mts'

function format(p: any) {
  if (p?.unit_amount == null || !p.currency) return null
  const n = p.unit_amount / 100
  const amount = new Intl.NumberFormat('en-GB', { style: 'currency', currency: p.currency.toUpperCase(), minimumFractionDigits: Number.isInteger(n) ? 0 : 2 }).format(n)
  const r = p.recurring
  if (!r) return amount
  return amount + '/' + (r.interval_count > 1 ? r.interval_count + ' ' + r.interval + 's' : r.interval)
}

export default async () => {
  const out: Record<string, string | null> = {}
  await Promise.all(Object.entries(PRICES).map(async ([plan, id]) => {
    try { out[plan] = format(await stripe('GET', `/prices/${id}`)) } catch { out[plan] = null }
  }))
  return json(out, 200, { 'cache-control': 'public, max-age=300' })
}

export const config = { path: '/api/prices', method: 'GET' }
