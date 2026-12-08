import { z } from "zod"

export const formInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().max(10000).default(""),
  questions: z.array(z.object({
    id: z.string().uuid().optional(),
    title: z.string().max(2000).default(""),
    description: z.string().max(10000).default(""),
    type: z.enum(["short_text", "long_text", "multiple_choice", "checkbox", "dropdown", "file_upload", "signature", "phone", "slot_booking", "section_break"]),
    required: z.boolean().default(false),
    options: z.array(z.string()).max(200).nullish().transform(value => value ?? []),
    settings: z.record(z.string(), z.unknown()).nullish().transform(value => value ?? {}),
    rules: z.array(z.object({ ifQuestionId: z.string(), operator: z.enum(["equals", "not_equals", "contains"]), value: z.string(), action: z.enum(["show", "hide"]) })).nullish().transform(value => value ?? []),
  })).max(200).default([]),
  settings: z.record(z.string(), z.unknown()).default({}),
})
