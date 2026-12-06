import crypto from "crypto"

function signingSecret() {
  const secret = process.env.APPROVAL_SIGNING_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!secret) throw new Error("Approval signing is not configured")
  return secret
}

export interface ApprovalPayload {
  responseId: string
  formId: string
  stage: number
  approverEmail: string
  action: "approve" | "reject"
  exp: number
}

export function createApprovalToken(payload: Omit<ApprovalPayload, "exp">): string {
  const fullPayload: ApprovalPayload = {
    ...payload,
    exp: Date.now() + 14 * 24 * 60 * 60 * 1000, // 14 days
  }
  const json = JSON.stringify(fullPayload)
  const b64 = Buffer.from(json).toString("base64url")
  const hmac = crypto.createHmac("sha256", signingSecret()).update(b64).digest("base64url")
  return `${b64}.${hmac}`
}

export function verifyApprovalToken(token: string): ApprovalPayload | null {
  try {
    const [b64, signature, extra] = token.split(".")
    if (!b64 || !signature || extra) return null

    const expectedSig = Buffer.from(crypto.createHmac("sha256", signingSecret()).update(b64).digest("base64url"))
    const actualSig = Buffer.from(signature)
    if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) return null

    const json = Buffer.from(b64, "base64url").toString("utf-8")
    const payload = JSON.parse(json) as ApprovalPayload

    if (!Number.isFinite(payload.exp) || Date.now() >= payload.exp || !Number.isInteger(payload.stage) || payload.stage < 1 || !payload.responseId || !payload.formId || typeof payload.approverEmail !== "string" || !["approve", "reject"].includes(payload.action)) return null
    return payload
  } catch {
    return null
  }
}
