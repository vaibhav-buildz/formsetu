import { NextRequest, NextResponse } from "next/server"
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js"
import { nanoid } from "nanoid"
import { z } from "zod"

const createFormSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(10000).default(""),
  questions: z.array(z.object({
    title: z.string().max(2000).optional(), type: z.string().max(50).optional(),
    required: z.boolean().optional(), options: z.array(z.string()).max(200).optional(),
    settings: z.record(z.string(), z.unknown()).optional(),
  })).max(200).default([]),
  settings: z.record(z.string(), z.unknown()).default({}),
})

const supabaseAdmin = createSupabaseAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// In-memory sliding window rate limiter: 60 requests/minute per key
const rateLimitMap = new Map<string, { count: number; resetAt: number }>()

function checkRateLimit(key: string, limit = 60, windowMs = 60000): boolean {
  const now = Date.now()
  const record = rateLimitMap.get(key)

  if (!record || now > record.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs })
    return true
  }

  if (record.count >= limit) {
    return false
  }

  record.count++
  return true
}

function getApiKey(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization") || ""
  const apiKeyHeader = req.headers.get("x-api-key") || ""
  const token = authHeader.startsWith("Bearer ") ? authHeader.substring(7) : apiKeyHeader
  return token ? token.trim() : null
}

// GET /api/v1/forms — List forms programmatically
export async function GET(req: NextRequest) {
  try {
    const token = getApiKey(req)
    if (!token) {
      return NextResponse.json(
        { error: "Missing API key. Provide 'x-api-key' or 'Authorization: Bearer <key>'." },
        { status: 401 }
      )
    }

    if (!checkRateLimit(token)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Maximum 60 requests per minute." },
        { status: 429 }
      )
    }

    // Query forms
    const { data: forms, error } = await supabaseAdmin
      .from("forms")
      .select("id, title, description, slug, status, created_at, settings")
      .eq("settings->>developer_api_key", token)
      .order("created_at", { ascending: false })
      .limit(50)

    if (error) {
      return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
    }

    const formattedForms = (forms || []).map((f) => ({
      id: f.id,
      title: f.title,
      description: f.description,
      slug: f.slug,
      status: f.status,
      createdAt: f.created_at,
      collectEmail: Boolean(f.settings?.collect_email),
    }))

    return NextResponse.json({
      success: true,
      total: formattedForms.length,
      forms: formattedForms,
    })
  } catch  {
    
    console.error("Request operation failed")
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}

// POST /api/v1/forms — Create a new form programmatically
export async function POST(req: NextRequest) {
  try {
    const token = getApiKey(req)
    if (!token) {
      return NextResponse.json(
        { error: "Missing API key. Provide 'x-api-key' or 'Authorization: Bearer <key>'." },
        { status: 401 }
      )
    }

    if (!checkRateLimit(token)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Maximum 60 requests per minute." },
        { status: 429 }
      )
    }

    const parsed = createFormSchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: "Invalid form payload" }, { status: 400 })
    const { title, description, questions, settings } = parsed.data

    // Resolve the key's owner before creating records.
    const { data: existingForm } = await supabaseAdmin
      .from("forms")
      .select("user_id")
      .eq("settings->>developer_api_key", token)
      .limit(1)
      .maybeSingle()

    if (!existingForm) return NextResponse.json({ error: "Invalid API key" }, { status: 403 })
    const userId = existingForm.user_id
    const formSlug = nanoid(10)

    const { data: newForm, error: formError } = await supabaseAdmin
      .from("forms")
      .insert([
        {
          user_id: userId,
          title: title.trim(),
          description: description || "",
          slug: formSlug,
          status: "draft",
          settings: {
            ...settings,
            createdViaApi: true,
            developer_api_key: token,
          },
        },
      ])
      .select()
      .single()

    if (formError || !newForm) {
      return NextResponse.json({ error: formError?.message || "Failed to create form" }, { status: 500 })
    }

    // Insert questions if provided
    if (Array.isArray(questions) && questions.length > 0) {
      const questionRows = questions.map((q, idx) => ({
        form_id: newForm.id,
        title: q.title || `Question ${idx + 1}`,
        type: q.type || "short_text",
        required: Boolean(q.required),
        options: q.options || [],
        position: idx,
        settings: q.settings || {},
      }))

      await supabaseAdmin.from("questions").insert(questionRows)
    }

    return NextResponse.json({
      success: true,
      message: "Form created successfully",
      form: {
        id: newForm.id,
        title: newForm.title,
        slug: newForm.slug,
        status: newForm.status,
        editUrl: `/dashboard/forms/${newForm.id}/edit`,
        publicUrl: `/f/${newForm.slug}`,
      },
    })
  } catch  {
    
    console.error("Request operation failed")
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}
