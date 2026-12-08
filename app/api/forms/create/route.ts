import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"
import { nanoid } from "nanoid"

export async function POST() {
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
            // Ignored when called from Route Handler if session is handled in middleware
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

  const slug = nanoid(10)

  const { data: newForm, error } = await supabase
    .from("forms")
    .insert([
      {
        title: "Untitled Form",
        slug,
        status: "draft",
        user_id: user.id,
      },
    ])
    .select()
    .single()

  if (error) {
    console.error("Request operation failed")
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }

  return NextResponse.json(newForm)
}
