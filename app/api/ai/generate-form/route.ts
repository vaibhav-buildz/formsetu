import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { nanoid } from "nanoid"
import { generateFormWithAI } from "@/lib/ai"

export async function POST(req: Request) {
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
          } catch {
            // Ignored in Route Handler when cookies are managed by middleware
          }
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
    const body = await req.json().catch(() => ({}))
    const { description } = body

    if (!description || typeof description !== "string" || !description.trim()) {
      return NextResponse.json(
        { error: "Please provide a description for the form." },
        { status: 400 }
      )
    }

    const generated = await generateFormWithAI(description)

    const slug = nanoid(10)
    const { data: newForm, error: formError } = await supabase.rpc("formsetu_create_form", {
      p_form: { title: generated.formTitle || "Untitled Form", slug, status: "draft", user_id: user.id },
      p_questions: generated.questions,
    })
    if (formError || !newForm) return NextResponse.json({ error: "Unable to create generated form" }, { status: 503 })

    return NextResponse.json({ formId: newForm.id })
  } catch (caughtError) {
    const error = caughtError instanceof Error ? caughtError : new Error("Operation failed")
    console.error("Request operation failed")
    if (error?.message === "AI_QUOTA_EXCEEDED") {
      return NextResponse.json(
        { error: "AI generation limit reached for today. Please try again later or contact support." },
        { status: 429 }
      )
    }
    return NextResponse.json(
      { error: "AI generation failed, please try again" },
      { status: 500 }
    )
  }
}
