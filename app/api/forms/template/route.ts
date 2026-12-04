import { formInputSchema } from "@/lib/form-schema"
import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { nanoid } from "nanoid"

export async function POST(req: NextRequest) {
  try {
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

    const parsed = formInputSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: "Invalid form payload" }, { status: 400 })
    const { title, description, questions, settings } = parsed.data
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 30) + "-" + nanoid(6)
    const { data: form, error } = await supabase.rpc("formsetu_create_form", {
      p_form: { user_id: user.id, title, description, slug, status: "draft", settings },
      p_questions: questions,
    })
    if (error || !form) return NextResponse.json({ error: "Unable to create form" }, { status: 503 })

    return NextResponse.json({ formId: form.id, slug: form.slug })
  } catch  {
    
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}
