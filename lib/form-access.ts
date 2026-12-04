import { createHmac, timingSafeEqual } from "node:crypto"

export function formAccessProof(formId: string, hash: string, expires = Date.now() + 30 * 60 * 1000) {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error("Form access signing is not configured")
  const signature = createHmac("sha256", secret).update(JSON.stringify([formId, hash, expires])).digest("hex")
  return `${expires}.${signature}`
}

export function verifyFormAccess(formId: string, hash: string, proof?: string) {
  if (!proof) return false
  const expires = Number(proof.split(".")[0])
  if (!Number.isSafeInteger(expires) || expires <= Date.now()) return false
  const expected = Buffer.from(formAccessProof(formId, hash, expires))
  const actual = Buffer.from(proof)
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}
