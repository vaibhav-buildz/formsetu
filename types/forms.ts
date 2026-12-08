import type { FormTheme } from "@/components/form-builder/ThemeStudioModal"

export type AnswerValue = string | string[] | number | boolean | null | { date: string; slot: string }
export type Answers = Record<string, AnswerValue | undefined>
export interface SubmissionResult { responseId?: string; personaReport?: string | null; certificateUrl?: string | null }
export interface ResponseMetadata {
  spamScore?: number
  isFlaggedSpam?: boolean
  spamReason?: string
  personaReport?: string
  submittedAt?: string
  certificate_url?: string
  certificateUrl?: string
  certificate_path?: string
  approvals?: { status: string; currentStage: number; history: unknown[] }
}

export interface QuestionSettings {
  placeholder?: string
  minChars?: number
  min_chars?: number
  maxChars?: number
  maxCharacterCount?: number
  max_chars?: number
  allowedTypes?: string[]
  maxSizeMB?: number
  minSelect?: number
  maxSelect?: number
  strictIndianPhone?: boolean
  slotDuration?: number
  startHour?: number
  endHour?: number
  shuffle?: boolean
}

export interface FormSettings {
  expires_at?: string | null
  response_limit?: number | string | null
  password_hash?: string | null
  password?: string
  clear_password?: boolean
  notify_on_response?: boolean
  email_verification_mode?: "none" | "login" | "otp"
  collect_email?: boolean
  conversational_mode?: boolean
  aiPersonaPrompt?: string | null
  webhookUrl?: string | null
  webhookSecret?: string | null
  certificateEnabled?: boolean
  certificateTemplate?: string | null
  approvalWorkflow?: { enabled: boolean; stages: { stage: number; approverEmail: string }[] }
  theme?: Partial<FormTheme> & { backgroundColor?: string; textColor?: string }
  versions?: import("@/components/form-builder/VersionHistoryModal").FormVersion[]
}
