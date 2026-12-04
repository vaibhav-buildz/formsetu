import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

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
    const body = await req.json()
    const formId = body.formId || body.form_id
    const orderedIds: string[] = body.orderedIds

    if (!formId || !Array.isArray(orderedIds)) {
      return NextResponse.json(
        { error: "formId and orderedIds array are required" },
        { status: 400 }
      )
    }

    // Verify form belongs to user
    const { data: form, error: formError } = await supabase
      .from("forms")
      .select("user_id")
      .eq("id", formId)
      .single()

    if (formError || !form) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 })
    }

    if (form.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const { error } = await supabase.rpc("formsetu_reorder_questions", { p_form_id: formId, p_ids: orderedIds })
    if (error) return NextResponse.json({ error: "Unable to reorder questions" }, { status: error.code === "22023" ? 400 : 503 })

    return NextResponse.json({ success: true })
  } catch (caughtError) {
    const error = caughtError instanceof Error ? caughtError : new Error("Operation failed")
    console.error("Request operation failed")
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}
