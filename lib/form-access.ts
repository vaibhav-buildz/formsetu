import { createHmac, timingSafeEqual } from "node:crypto"

export function formAccessProof(formId: string, hash: string) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error("Form access signing is not configured")
  return createHmac("sha256", secret).update(JSON.stringify([formId, hash])).digest("hex")
}

export function verifyFormAccess(formId: string, hash: string, proof?: string) {
  if (!proof) return false
  const expected = Buffer.from(formAccessProof(formId, hash))
  const actual = Buffer.from(proof)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
