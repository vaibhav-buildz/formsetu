import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js"
import { NextResponse } from "next/server"
import { matchesOtp, otpVerifier } from "@/lib/otp"
import { formAccessProof } from "@/lib/form-access"

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const supabase = createSupabaseAdminClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)

  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)

    let formQuery = supabase
      .from("forms")
      .select("id, title, settings, status")
      .eq("status", "published")

    if (isUuid) {
      formQuery = formQuery.or(`id.eq.${id},slug.eq.${id}`)
    } else {
      formQuery = formQuery.eq("slug", id)
    }

    const { data: form, error: formError } = await formQuery.maybeSingle()

    if (formError || !form) {
      return NextResponse.json(
        { error: "Form not found or not published" },
        { status: 404 }
      )
    }

    const body = await req.json().catch(() => ({}))
    const { email, code } = body

    if (!email || typeof email !== "string" || !email.trim()) {
      return NextResponse.json({ error: "Email is required" }, { status: 400 })
    }

    if (!code || typeof code !== "string" || !code.trim()) {
      return NextResponse.json({ error: "Verification code is required" }, { status: 400 })
    }

    const cleanEmail = email.trim().toLowerCase()
    const cleanCode = code.trim()
    if (!/^\d{6}$/.test(cleanCode)) return NextResponse.json({ error: "Invalid verification code" }, { status: 400 })
    const { data: allowed, error: rateError } = await supabase.rpc("formsetu_take_rate_limit", { p_key: otpVerifier(form.id, cleanEmail, "verification"), p_limit: 6, p_seconds: 600 })
    if (rateError) return NextResponse.json({ error: "Verification temporarily unavailable" }, { status: 503 })
    if (!allowed) return NextResponse.json({ error: "Too many verification attempts" }, { status: 429 })



    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    const dbClient = createSupabaseAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey!
    )

    const now = Date.now()

    // Find recent OTP verifications for this form and email
    const { data: records, error: fetchError } = await dbClient
      .from("email_otp_verifications")
      .select("*")
      .eq("form_id", form.id)
      .eq("email", cleanEmail)
      .order("created_at", { ascending: false })
      .limit(10)



    if (fetchError || !records || records.length === 0) {
      return NextResponse.json(
        { error: "No verification code requested for this email. Please request a new code." },
        { status: 400 }
      )
    }

    // Find the matching unexpired OTP record
    const matchingRecord = records.find((r) => {
      const storedOtp = r.otp ?? r.code
      const isCodeMatch = !r.verified && matchesOtp(storedOtp, form.id, cleanEmail, cleanCode)
      const expTime = new Date(r.expires_at).getTime()
      const isNotExpired = !isNaN(expTime) && expTime >= now
      return isCodeMatch && isNotExpired
    })

    if (!matchingRecord) {
      // Check if code matched an expired record
      const expiredMatch = records.find((r) => {
        const storedOtp = r.otp ?? r.code
        return matchesOtp(storedOtp, form.id, cleanEmail, cleanCode)
      })
      if (expiredMatch) {
        return NextResponse.json(
          { error: "Verification code has expired. Please request a new code." },
          { status: 400 }
        )
      }

      return NextResponse.json(
        { error: "Invalid verification code. Please check the code and try again." },
        { status: 400 }
      )
    }

    // Mark as verified
    const { data: updated, error: updateErr } = await dbClient
      .from("email_otp_verifications")
      .update({ verified: true, expires_at: new Date(now + 30 * 60 * 1000).toISOString() })
      .eq("id", matchingRecord.id)
      .eq("verified", false)
      .select("id")
      .maybeSingle()

    if (updateErr) {
      console.error("Verification operation failed")
      return NextResponse.json({ error: "Unable to save verification" }, { status: 503 })
    }
    if (!updated) return NextResponse.json({ error: "Verification code already used" }, { status: 409 })

    const response = NextResponse.json({
      success: true,
      verified: true,
      message: "Email successfully verified",
    })
    response.cookies.set(`form-otp-${form.id}`, formAccessProof(form.id, `otp:${cleanEmail}:${matchingRecord.id}`), { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 1800 })
    return response
  } catch {
    console.error("Verification operation failed")
    return NextResponse.json(
      { error: "Unable to complete verification" },
      { status: 500 }
    )
  }
}
