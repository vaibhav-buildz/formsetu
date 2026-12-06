import { dispatchWebhook } from "@/lib/webhook"
import { validateSubmissionAnswers } from "@/lib/form-validation"
import { NextRequest, NextResponse } from "next/server"
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js"
import { evaluateSpamScoreWithAI } from "@/lib/ai"

const supabaseAdmin = createSupabaseAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)


// Authenticate API key or bearer token
async function authenticateApiKey(req: NextRequest, formId: string) {
  const authHeader = req.headers.get("authorization") || ""
  const apiKeyHeader = req.headers.get("x-api-key") || ""
  const token = authHeader.startsWith("Bearer ") ? authHeader.substring(7) : apiKeyHeader

  if (!token) {
    return { error: "Missing API Key. Provide 'x-api-key' header or 'Authorization: Bearer <key>'.", status: 401 }
  }

  // Check if form or organization has this API key in settings or org_profiles
  const { data: form } = await supabaseAdmin
    .from("forms")
    .select("id, user_id, settings")
    .eq("id", formId)
    .single()

  if (!form) {
    return { error: "Form not found", status: 404 }
  }

  // Developer API key matches either form.settings.api_key or a formsetu developer key
  const validKey = form.settings?.developer_api_key
  if (!validKey || token !== validKey) {
    return { error: "Invalid API Key for this form.", status: 403 }
  }

  return { form }
}

// GET /api/v1/forms/[id]/submissions — List submissions programmatically
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: formId } = await params
    const authResult = await authenticateApiKey(req, formId)
    if ("error" in authResult) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const { data: submissions, error } = await supabaseAdmin
      .from("responses")
      .select("id, respondent_email, answers, metadata, submitted_at")
      .eq("form_id", formId)
      .order("submitted_at", { ascending: false })

    if (error) {
      return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
    }

    return NextResponse.json({
      success: true,
      form_id: formId,
      total: submissions.length,
      submissions,
    })
  } catch  {
    
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}

// POST /api/v1/forms/[id]/submissions — Submit response programmatically
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: formId } = await params
    const authResult = await authenticateApiKey(req, formId)
    if ("error" in authResult) {
      return NextResponse.json({ error: authResult.error }, { status: authResult.status })
    }

    const body = await req.json()
    const { answers, respondent_email } = body

    if (!answers || typeof answers !== "object" || Array.isArray(answers) || (respondent_email !== undefined && typeof respondent_email !== "string")) {
      return NextResponse.json(
        { error: "Invalid payload. 'answers' object is required." },
        { status: 400 }
      )
    }

    const { data: questions, error: questionError } = await supabaseAdmin.from("questions").select("id,type,title,required,position,options,settings,rules").eq("form_id", formId)
    if (questionError || !questions) return NextResponse.json({ error: "Unable to validate response" }, { status: 503 })
    const answerError = validateSubmissionAnswers(questions, answers)
    if (answerError) return NextResponse.json({ error: answerError }, { status: 400 })

    // Evaluate AI spam
    let isSpam = false
    let spamReason: string | undefined
    try {
      const spamCheck = await evaluateSpamScoreWithAI(answers)
      isSpam = spamCheck.isFlagged
      spamReason = spamCheck.reason
    } catch {}

    // Insert response
    const { data: newResponse, error } = await supabaseAdmin.rpc("formsetu_insert_response", {
      p_row: { form_id: formId, respondent_email: respondent_email || null, answers,
        metadata: { is_spam: isSpam, spam_reason: spamReason, source: "developer_api_v1", approval_status: "pending",
          ...(authResult.form.settings?.approvalWorkflow?.enabled ? { approvals: { status: "pending", currentStage: 1, history: [] } } : {}) } },
      p_key: req.headers.get("idempotency-key"),
    })
    if (error || !newResponse) {
      return NextResponse.json({ error: "Unable to save response" }, { status: error?.code === "P0001" ? 403 : error?.code === "23505" ? 409 : error?.code === "22023" ? 400 : 503 })
    }

    // Trigger Outgoing Webhooks if configured
    if (!newResponse._replayed && authResult.form.settings?.webhookUrl) {
      try {
        await dispatchWebhook(authResult.form.settings.webhookUrl, {
          event: "form_response.submitted", form_id: formId, response_id: newResponse.id,
          respondent_email: respondent_email || null, answers, metadata: newResponse.metadata,
          submitted_at: newResponse.submitted_at,
        }, authResult.form.settings.webhookSecret)
      } catch {
        console.warn("Request operation failed")
      }
    }

    return NextResponse.json({
      success: true,
      response_id: newResponse.id,
      submitted_at: newResponse.submitted_at,
      is_spam: isSpam,
    })
  } catch  {
    
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}
