import { createServerClient } from "@supabase/ssr"
import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js"
import { cookies } from "next/headers"
import { NextResponse } from "next/server"

import bcrypt from "bcryptjs"

export async function PATCH(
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
    const body = await req.json()


    // Verify form belongs to user and get existing settings
    const { data: existingForm, error: fetchError } = await supabase
      .from("forms")
      .select("user_id, settings, status")
      .eq("id", id)
      .single()

    if (fetchError || !existingForm) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 })
    }

    if (existingForm.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    const updateData: Record<string, unknown> = {}
    if (body.title !== undefined) updateData.title = body.title
    if (body.description !== undefined) updateData.description = body.description
    if (body.status !== undefined) updateData.status = body.status
    if (body.slug !== undefined) updateData.slug = body.slug

    const isPublished = existingForm.status === "published"
    const isUpdatingSettings = body.settings && typeof body.settings === "object"



    // Automatic slug regeneration whenever settings are updated on an already-published form
    if (body.regenerate_slug || body.settings?.regenerate_slug || (isPublished && isUpdatingSettings)) {
      const { nanoid } = await import("nanoid")
      const newSlug = nanoid(10)

      updateData.slug = newSlug
    }

    if (body.settings && typeof body.settings === "object") {
      const mergedSettings = {
        ...(existingForm.settings || {}),
        ...body.settings,
      }
      delete mergedSettings.regenerate_slug

      // Handle server-side password hashing
      if (body.settings.password && typeof body.settings.password === "string") {
        const hashedPassword = await bcrypt.hash(body.settings.password, 10)
        mergedSettings.password_hash = hashedPassword
        delete mergedSettings.password
      } else if (body.settings.clear_password) {
        mergedSettings.password_hash = null
        delete mergedSettings.clear_password
      }

      updateData.settings = mergedSettings

    }

    // Use admin client when slug is being updated (RLS may block slug column updates via anon client)
    const writeClient = updateData.slug
      ? createSupabaseAdminClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        )
      : supabase

    // Update form
    const { data: updatedForm, error: updateError } = await writeClient
      .from("forms")
      .update(updateData)
      .eq("id", id)
      .eq("user_id", user.id)
      .eq("settings", JSON.stringify(existingForm.settings || {}))
      .eq("status", existingForm.status)
      .select()
      .maybeSingle()



    if (updateError) {
      console.error("Request operation failed")
      return NextResponse.json({ error: "Unable to update form" }, { status: 500 })
    }
    if (!updatedForm) return NextResponse.json({ error: "Form changed. Reload before saving again." }, { status: 409 })

    return NextResponse.json(updatedForm)
  } catch  {
    
    console.error("Request operation failed")
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}

export async function DELETE(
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
    // Verify form belongs to user
    const { data: existingForm, error: fetchError } = await supabase
      .from("forms")
      .select("user_id")
      .eq("id", id)
      .single()

    if (fetchError || !existingForm) {
      return NextResponse.json({ error: "Form not found" }, { status: 404 })
    }

    if (existingForm.user_id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    }

    // Delete form
    const { error: deleteError } = await supabase
      .from("forms")
      .delete()
      .eq("id", id)

    if (deleteError) {
      console.error("Request operation failed")
      return NextResponse.json({ error: "Unable to delete form" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch  {
    
    console.error("Request operation failed")
    return NextResponse.json({ error: "Unable to complete request" }, { status: 500 })
  }
}

