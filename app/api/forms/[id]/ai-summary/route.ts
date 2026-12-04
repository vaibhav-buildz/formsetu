import { NextResponse } from "next/server"
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js"
import { summarizeResponsesWithAI } from "@/lib/ai"
import { createAuthenticatedClient } from "@/lib/server-auth"

export async function GET(
  request: Request,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const { id: formId } = await props.params
    const client = await createAuthenticatedClient()
    const { data: { user } } = await client.auth.getUser()
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    const { data: owned } = await client.from("forms").select("user_id").eq("id", formId).maybeSingle()
    if (!owned || owned.user_id !== user.id) return NextResponse.json({ error: "Forbidden" }, { status: 403 })

    const admin = createSupabaseAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const { data: form } = await admin
      .from("forms")
      .select("title, settings")
      .eq("id", formId)
      .single()

    if (!form) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 })
    }

    const { data: responses, error } = await admin
      .from("responses")
      .select("answers")
      .eq("form_id", formId)
      .limit(100)

    if (error || !responses || responses.length === 0) {
      return NextResponse.json(
        { error: "No responses available to summarize yet." },
        { status: 400 }
      )
    }

    const answersList = responses.map((r) => r.answers)
    const summary = await summarizeResponsesWithAI(form.title, answersList)

    return NextResponse.json({ summary })
  } catch (caughtError) {
    const err = caughtError instanceof Error ? caughtError : new Error("Operation failed")
    console.error("Request operation failed")
    return NextResponse.json(
      { error: "Unable to complete request" },
      { status: 500 }
    )
  }
}
