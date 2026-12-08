import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { z } from "zod"

const eventSchema = z.object({
  eventType: z.enum(["question_viewed", "question_answered", "question_abandoned"]),
  questionId: z.uuid(),
})

export async function POST(request: Request, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params
  const input = eventSchema.safeParse(await request.json().catch(() => null))
  if (!z.uuid().safeParse(id).success || !input.success) {
    return NextResponse.json({ error: "Invalid analytics event" }, { status: 400 })
  }
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
  const { data, error } = await admin.rpc("formsetu_record_event", {
    p_form_id: id, p_question_id: input.data.questionId, p_event: input.data.eventType,
  })
  if (error) return NextResponse.json({ error: "Unable to record event" }, { status: 503 })
  if (!data) return NextResponse.json({ error: "Form or question not found" }, { status: 404 })
  return NextResponse.json({ ok: true })
}
