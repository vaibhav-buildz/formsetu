import type { SupabaseClient } from "@supabase/supabase-js"

export async function certificateDownload(client: SupabaseClient, formId: string, responseId: string, metadata: { certificate_path?: string; certificate_url?: string; certificateUrl?: string } | null) {
  if (!metadata?.certificate_path && !metadata?.certificate_url && !metadata?.certificateUrl) return null
  const expectedPath = `${formId}/${responseId}.pdf`
  if (metadata.certificate_path && metadata.certificate_path !== expectedPath) return null
  const { data, error } = await client.storage.from("certificates").createSignedUrl(expectedPath, 3600)
  return error ? null : data?.signedUrl ?? null
}
