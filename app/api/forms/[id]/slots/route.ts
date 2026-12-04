import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: formIdOrSlug } = await params
    const { searchParams } = new URL(request.url)
    const targetDate = searchParams.get("date")

    if (!targetDate) {
      return NextResponse.json({ bookedSlots: [] })
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return NextResponse.json({ error: "Invalid date" }, { status: 400 })

    const serviceRoleKey =
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

    const adminSupabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      serviceRoleKey!,
      {
        cookies: {
          getAll() { return [] },
          setAll() {},
        },
      }
    )

    // Resolve form ID if slug was passed
    let query = adminSupabase
      .from("forms")
      .select("id, settings")
      .eq("status", "published")
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(formIdOrSlug)
    query = query.eq(isUuid ? "id" : "slug", formIdOrSlug)
    const { data: form } = await query.maybeSingle()

    if (!form) {
      return NextResponse.json({ bookedSlots: [] })
    }

    const { data: questions, error: questionError } = await adminSupabase.from("questions").select("id").eq("form_id", form.id).eq("type", "slot_booking")
    if (questionError) return NextResponse.json({ error: "Unable to load booking availability" }, { status: 503 })
    if (!questions?.length) return NextResponse.json({ bookedSlots: [] })
    // Only booking answers can contribute to public availability.
    const { data: responses, error } = await adminSupabase
      .from("responses")
      .select("answers")
      .eq("form_id", form.id)

    if (error || !responses) {
      return NextResponse.json({ bookedSlots: [] })
    }

    const bookedSlots: string[] = []

    for (const r of responses) {
      const answers = r.answers || {}
      for (const question of questions) {
        const val = answers[question.id]
        if (typeof val === "string" && val.startsWith(`${targetDate} `)) {
          const slot = val.slice(targetDate.length).trim()
          if (slot && !bookedSlots.includes(slot)) {
            bookedSlots.push(slot)
          }
        }
      }
    }

    return NextResponse.json({ bookedSlots })
  } catch {
    console.error("Request operation failed")
    return NextResponse.json({ bookedSlots: [] })
  }
}
