import { certificateDownload } from "@/lib/certificate-access"
import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js"

const supabaseAdmin = createSupabaseAdminClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)


export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const requestedEmail = searchParams.get("email")?.trim().toLowerCase()
    let email: string | undefined

    // Also check authenticated user session if email not provided
    if (!email) {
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
      if (user?.email) {
        email = user.email.toLowerCase()
      }
    }

    if (!email) {
      return NextResponse.json(
        { error: "Authentication required to look up your submissions." },
        { status: 401 }
      )
    }

    if (requestedEmail && requestedEmail !== email) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }
    // Query only the authenticated respondent's records.
    const { data: responses, error } = await supabaseAdmin
      .from("responses")
      .select(`
        id,
        form_id,
        respondent_email,
        answers,
        metadata,
        submitted_at,
        forms:form_id (
          id,
          title,
          slug
        )
      `)
      .eq("respondent_email", email)
      .order("submitted_at", { ascending: false })

    if (error) {
      console.error("Request operation failed")
      return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
    }

    const formatted = await Promise.all((responses || []).map(async (r: {
      id: string; form_id: string; submitted_at: string; answers: Record<string, unknown> | null;
      metadata: { approvals?: { status?: string }; approval_status?: string; certificate_path?: string; certificateUrl?: string; certificate_url?: string; personaReport?: string; persona_report?: string } | null;
      forms: { title: string; slug: string } | { title: string; slug: string }[] | null;
    }) => {
      const formInfo = Array.isArray(r.forms) ? r.forms[0] : r.forms
      const metadata = r.metadata || {}
      return {
        id: r.id,
        formId: r.form_id,
        formTitle: formInfo?.title || "Untitled Form",
        formSlug: formInfo?.slug,
        createdAt: r.submitted_at,
        status: metadata.approvals?.status || metadata.approval_status || "submitted",
        certificateUrl: await certificateDownload(supabaseAdmin, r.form_id, r.id, metadata),
        personaReport: metadata.personaReport || metadata.persona_report || null,
        answersCount: Object.keys(r.answers || {}).length,
      }
    }))

    return NextResponse.json({ email, submissions: formatted })
  } catch {
    console.error("Request operation failed")
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}
