import { NextResponse } from "next/server"
import { z } from "zod"
import { createAuthenticatedClient } from "@/lib/server-auth"
import { formInputSchema } from "@/lib/form-schema"

const schema = formInputSchema.extend({ publish: z.boolean(), slug: z.string().min(1).max(100).regex(/^[a-zA-Z0-9_-]+$/).optional() })
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const client = await createAuthenticatedClient()
  const { data: { user } } = await client.auth.getUser()
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success || !z.uuid().safeParse(id).success) return NextResponse.json({ error: "Invalid snapshot" }, { status: 400 })
  const { questions, publish, ...form } = parsed.data
  const { data, error } = await client.rpc("formsetu_save_snapshot", { p_form_id: id, p_form: form, p_questions: questions, p_publish: publish })
  if (error) return NextResponse.json({ error: "Unable to save snapshot" }, { status: error.code === "42501" ? 403 : error.code === "23505" ? 409 : 503 })
  return NextResponse.json(data)
}
