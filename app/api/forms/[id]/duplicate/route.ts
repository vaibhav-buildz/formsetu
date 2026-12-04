import type { QuestionRule } from "@/components/form-builder/QuestionCard"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { nanoid } from "nanoid"

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const cookieStore = await cookies()

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {}
        },
      },
    }
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    // 1. Fetch form
    const { data: existingForm, error: formError } = await supabase
      .from("forms")
      .select("*")
      .eq("id", id)
      .single()

    if (formError || !existingForm) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 })
    }

    if (existingForm.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // 2. Fetch questions
    const { data: questions, error: questionError } = await supabase
      .from("questions")
      .select("*")
      .eq("form_id", existingForm.id)
      .order("position", { ascending: true })

    if (questionError) return NextResponse.json({ error: "Unable to read questions" }, { status: 503 })
    const idMap = new Map<string, string>((questions || []).map(q => [q.id, crypto.randomUUID()]))
    const copiedQuestions = (questions || []).map(q => ({
      ...q,
      id: idMap.get(q.id),
      rules: (q.rules || []).map((rule: QuestionRule) => ({ ...rule, ifQuestionId: idMap.get(rule.ifQuestionId) || rule.ifQuestionId })),
    }))
    const { data: newForm, error: createError } = await supabase.rpc("formsetu_create_form", {
      p_form: { user_id: user.id, title: "Copy of " + (existingForm.title || "Untitled Form"), description: existingForm.description || "", slug: nanoid(10), status: "draft", settings: existingForm.settings || {} },
      p_questions: copiedQuestions,
    })
    if (createError || !newForm) return NextResponse.json({ error: "Unable to duplicate form" }, { status: 503 })

    return NextResponse.json({ success: true, newFormId: newForm.id })
  } catch  {
    
    console.error("Request operation failed")
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}
