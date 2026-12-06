import { createHmac, timingSafeEqual } from "node:crypto"

export function otpVerifier(formId: string, email: string, code: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error("Verification signing is not configured")
  return "hmac:" + createHmac("sha256", secret).update(JSON.stringify([formId, email.toLowerCase(), code])).digest("hex")
}

export function matchesOtp(stored: unknown, formId: string, email: string, code: string) {
  if (typeof stored !== "string" && typeof stored !== "number") return false
  const value = String(stored).trim()
  const expected = value.startsWith("hmac:") ? otpVerifier(formId, email, code) : code
  const left = Buffer.from(value)
  const right = Buffer.from(expected)
  return left.length === right.length && timingSafeEqual(left, right)
}
