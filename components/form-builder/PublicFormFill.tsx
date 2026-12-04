"use client"
import type { FormSettings, QuestionSettings, Answers, SubmissionResult } from "@/types/forms"


import * as React from "react"
import { useForm, Controller, type ControllerRenderProps, type FieldErrors, useWatch } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PasswordInput } from "@/components/ui/password-input"
import { Textarea } from "@/components/ui/textarea"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import Link from "next/link"
import { createClient } from "@/lib/supabase"
import { CheckCircle2, Loader2, Lock, Upload, FileText, Trash2, Mail, Sparkles, Award, Globe, WifiOff } from "lucide-react"
import { z } from "zod"
import { SUPPORTED_LANGUAGES, useLanguage, LanguageToggle } from "@/lib/i18n"
import { SignatureCanvas } from "@/components/form-viewer/SignatureCanvas"
import { VoiceInputButton } from "@/components/form-viewer/VoiceInputButton"
import { SlotBookingPicker } from "@/components/form-viewer/SlotBookingPicker"

import { type QuestionRule } from "./QuestionCard"


function formatBytes(bytes: number, decimals = 1) {
  if (!bytes || bytes === 0) return "0 Bytes"
  const k = 1024
  const dm = decimals < 0 ? 0 : decimals
  const sizes = ["Bytes", "KB", "MB", "GB"]
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i]
}

function subscribeOnline(notify: () => void) {
  window.addEventListener("online", notify)
  window.addEventListener("offline", notify)
  return () => { window.removeEventListener("online", notify); window.removeEventListener("offline", notify) }
}
const readOnline = () => navigator.onLine
const serverOnline = () => true

interface FileUploadFieldProps {
  formId: string
  question: Question
  field: ControllerRenderProps<Answers>
}

function FileUploadField({ formId, question, field }: FileUploadFieldProps) {
  const [isDragging, setIsDragging] = React.useState(false)
  const [isUploading, setIsUploading] = React.useState(false)
  const [uploadError, setUploadError] = React.useState<string | null>(null)
  const [fileDetails, setFileDetails] = React.useState<{ name: string; size: number } | null>(null)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const allowedTypes = React.useMemo(() => question.settings?.allowedTypes || ["image/*", "application/pdf", ".doc/.docx"], [question.settings?.allowedTypes])
  const maxSizeMB: number = question.settings?.maxSizeMB ?? 5

  const acceptString = React.useMemo(() => {
    return allowedTypes
      .map((t) => (t === ".doc/.docx" ? ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" : t))
      .join(",")
  }, [allowedTypes])

  const typeLabelsMap: Record<string, string> = {
    "image/*": "Image",
    "application/pdf": "PDF",
    ".doc/.docx": "Document",
  }
  const allowedNames = allowedTypes.map((t) => typeLabelsMap[t] || t).join(", ")

  const validateFile = (file: File): string | null => {
    const maxBytes = maxSizeMB * 1024 * 1024
    if (file.size > maxBytes) {
      return `File size exceeds max limit of ${maxSizeMB}MB`
    }

    if (allowedTypes.length > 0) {
      const fileNameLower = file.name.toLowerCase()
      const isAllowed = allowedTypes.some((t) => {
        if (t === "image/*") return file.type.startsWith("image/")
        if (t === "application/pdf") return file.type === "application/pdf" || fileNameLower.endsWith(".pdf")
        if (t === ".doc/.docx") return fileNameLower.endsWith(".doc") || fileNameLower.endsWith(".docx") || file.type.includes("word") || file.type.includes("document")
        return true
      })

      if (!isAllowed) {
        return `Invalid file type. Allowed: ${allowedNames}`
      }
    }

    return null
  }

  const handleUpload = async (file: File) => {
    setUploadError(null)
    const err = validateFile(file)
    if (err) {
      setUploadError(err)
      return
    }

    setIsUploading(true)
    try {
      const timestamp = Date.now()
      const sanitizedName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_")
      const storagePath = `${formId}/${timestamp}-${sanitizedName}`

      const supabase = createClient()
      const { error: uploadErr } = await supabase.storage
        .from("response-files")
        .upload(storagePath, file, { cacheControl: "3600", upsert: true })

      if (uploadErr) {
        throw new Error(uploadErr.message || "Upload failed")
      }

      setFileDetails({ name: file.name, size: file.size })
      field.onChange(storagePath)
    } catch (caughtError) {
    const error = caughtError instanceof Error ? caughtError : new Error("Operation failed")
      console.error("Storage upload error:", error)
      setUploadError(error.message || "Failed to upload file. Please try again.")
    } finally {
      setIsUploading(false)
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      handleUpload(file)
    }
  }

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      handleUpload(file)
    }
  }

  const handleRemove = () => {
    field.onChange("")
    setFileDetails(null)
    setUploadError(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const storedPath = typeof field.value === "string" ? field.value : ""
  const hasFile = Boolean(storedPath)

  if (hasFile) {
    const displayName = fileDetails?.name || storedPath.split("/").pop()?.replace(/^\d+-/, "") || "Uploaded File"
    return (
      <div className="flex items-center justify-between p-3.5 rounded-lg border border-border bg-card shadow-sm">
        <div className="flex items-center space-x-3 truncate">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
            <FileText className="h-5 w-5" />
          </div>
          <div className="truncate">
            <p className="text-sm font-medium text-foreground truncate">{displayName}</p>
            {fileDetails && (
              <p className="text-xs text-muted-foreground">{formatBytes(fileDetails.size)}</p>
            )}
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={handleRemove}
          className="text-muted-foreground hover:text-destructive hover:bg-destructive/10 shrink-0 ml-2"
        >
          <Trash2 className="h-4 w-4 mr-1" /> Remove
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => !isUploading && fileInputRef.current?.click()}
        className={`relative flex flex-col items-center justify-center rounded-lg border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
          isDragging
            ? "border-primary bg-primary/5"
            : "border-border hover:border-primary/50 hover:bg-accent/40 bg-muted/20"
        } ${isUploading ? "opacity-60 pointer-events-none" : ""}`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={acceptString}
          onChange={handleFileChange}
          className="hidden"
          disabled={isUploading}
        />

        {isUploading ? (
          <div className="flex flex-col items-center justify-center space-y-2 py-2">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium text-foreground">Uploading file...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center space-y-2">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary mb-1">
              <Upload className="h-6 w-6" />
            </div>
            <p className="text-sm font-medium text-foreground">
              <span className="text-primary underline font-semibold">Click to upload</span> or drag and drop
            </p>
            <p className="text-xs text-muted-foreground">
              {allowedNames ? `${allowedNames} ` : ""}up to {maxSizeMB}MB
            </p>
          </div>
        )}
      </div>

      {uploadError && (
        <p className="text-xs font-medium text-destructive">{uploadError}</p>
      )}
    </div>
  )
}

export interface Question {
  id: string
  type: string
  title: string
  description?: string
  required: boolean
  position: number
  options?: string[]
  settings?: QuestionSettings
  rules?: QuestionRule[]
}

interface PublicFormFillProps {
  form: {
    id: string
    title: string
    description?: string
    slug: string
    settings?: FormSettings
  }
  questions: Question[]
  initialResponseCount?: number
}

/**
 * Evaluates conditional logic rules for a question against current form answers.
 *
 * Rule Precedence Strategy:
 * 1. If a question has NO rules, it is visible by default (returns true).
 * 2. If a question HAS rules, it starts hidden by default unless evaluated:
 *    - If ANY matching rule has action === 'hide', the question is HIDDEN (returns false) — 'hide' rules override.
 *    - Otherwise, if there is at least one 'show' rule and any 'show' rule condition matches, the question is VISIBLE (returns true).
 *    - If there are ONLY 'hide' rules and none matched, the question is VISIBLE (returns true).
 *    - If there are 'show' rules and none matched, the question is HIDDEN (returns false).
 */
export function evaluateRules(question: Question, answers: Record<string, unknown>): boolean {
  if (!question.rules || question.rules.length === 0) {
    return true
  }

  let hasHideMatch = false
  let hasShowRule = false
  let hasShowMatch = false

  for (const rule of question.rules) {
    const answerVal = answers[rule.ifQuestionId]
    let isMatch = false

    if (answerVal !== undefined && answerVal !== null) {
      if (Array.isArray(answerVal)) {
        if (rule.operator === "equals") {
          isMatch = answerVal.includes(rule.value)
        } else if (rule.operator === "not_equals") {
          isMatch = !answerVal.includes(rule.value)
        } else if (rule.operator === "contains") {
          const target = (rule.value || "").toLowerCase()
          isMatch = answerVal.some((item) => String(item).toLowerCase().includes(target))
        }
      } else {
        const strVal = String(answerVal).trim()
        const target = (rule.value || "").trim()

        if (rule.operator === "equals") {
          isMatch = strVal === target
        } else if (rule.operator === "not_equals") {
          isMatch = strVal !== target
        } else if (rule.operator === "contains") {
          isMatch = strVal.toLowerCase().includes(target.toLowerCase())
        }
      }
    } else {
      if (rule.operator === "not_equals" && rule.value) {
        isMatch = true
      }
    }

    if (rule.action === "hide") {
      if (isMatch) {
        hasHideMatch = true
      }
    } else if (rule.action === "show") {
      hasShowRule = true
      if (isMatch) {
        hasShowMatch = true
      }
    }
  }

  if (hasHideMatch) {
    return false
  }

  if (hasShowRule) {
    return hasShowMatch
  }

  return true
}

export interface FormSection {
  header?: Question
  questions: Question[]
}

export function parseSections(questions: Question[]): FormSection[] {
  const sections: FormSection[] = []
  let currentSection: FormSection = { questions: [] }

  for (const q of questions) {
    if (q.type === "section_break") {
      if (currentSection.header || currentSection.questions.length > 0) {
        sections.push(currentSection)
      }
      currentSection = { header: q, questions: [] }
    } else {
      currentSection.questions.push(q)
    }
  }

  if (currentSection.header || currentSection.questions.length > 0 || sections.length === 0) {
    sections.push(currentSection)
  }

  return sections
}

export function validateQuestion(question: Question, answers: Record<string, unknown>): string | null {
  if (question.type === "section_break" || !evaluateRules(question, answers)) {
    return null
  }

  // Non-required questions MUST NEVER fail validation or block navigation/submission
  if (!question.required) {
    return null
  }

  const value = answers[question.id]

  switch (question.type) {
    case "short_text":
    case "long_text": {
      const strVal = typeof value === "string" ? value.trim() : ""
      const rawLen = typeof value === "string" ? value.length : 0

      if (!strVal) {
        return "This question is required"
      }

      const minChars = question.settings?.minChars ?? question.settings?.min_chars
      if (minChars && typeof minChars === "number" && minChars > 0 && rawLen < minChars) {
        return `Minimum ${minChars} characters required`
      }

      const maxChars =
        question.settings?.maxChars ??
        question.settings?.maxCharacterCount ??
        question.settings?.max_chars
      if (maxChars && typeof maxChars === "number" && maxChars > 0 && rawLen > maxChars) {
        return `Maximum ${maxChars} characters allowed`
      }

      return null
    }

    case "multiple_choice":
    case "dropdown": {
      const strVal = typeof value === "string" ? value.trim() : ""
      if (!strVal) {
        return "Please select an option"
      }
      return null
    }

    case "checkbox": {
      const arr = Array.isArray(value) ? value : []
      const min = question.settings?.minSelect
      const max = question.settings?.maxSelect

      const requiredMin = min && typeof min === "number" && min > 0 ? min : 1
      if (arr.length < requiredMin) {
        return requiredMin === 1
          ? "Please select at least 1 option"
          : `Please select at least ${requiredMin} options`
      }

      if (max && typeof max === "number" && max > 0 && arr.length > max) {
        return `Please select at most ${max} options`
      }

      return null
    }

    case "file_upload": {
      if (!value || typeof value !== "string" || !value.trim()) {
        return "This question is required"
      }
      return null
    }

    case "phone": {
      const strVal = typeof value === "string" ? value.trim() : ""
      if (!strVal) {
        return "This question is required"
      }
      const digitsOnly = strVal.replace(/\D/g, "")
      const last10 = digitsOnly.length > 10 ? digitsOnly.slice(-10) : digitsOnly
      if (question.settings?.strictIndianPhone !== false) {
        if (!/^[6-9]\d{9}$/.test(last10)) {
          return "Please enter a valid 10-digit Indian phone number (e.g. 9876543210)"
        }
      }
      return null
    }

    case "signature": {
      if (!value || typeof value !== "string" || !value.trim()) {
        return "Signature is required"
      }
      return null
    }

    case "slot_booking": {
      if (!value || typeof value !== "string" || !value.trim()) {
        return "Please select an appointment date and slot"
      }
      return null
    }

    default: {

      if (!value || (typeof value === "string" && !value.trim())) {
        return "This question is required"
      }
      return null
    }
  }
}

export function PublicFormFill({ form, questions, initialResponseCount = 0 }: PublicFormFillProps) {
  const [submitted, setSubmitted] = React.useState(false)
  const [submitError, setSubmitError] = React.useState<string | null>(null)
  const [currentSectionIndex, setCurrentSectionIndex] = React.useState(0)
  const [submissionsCount, setSubmissionsCount] = React.useState(0)
  const submissionAttempt = React.useRef<{ key: string; payload: string } | null>(null)

  // Email Verification Mode
  const verificationMode: "none" | "login" | "otp" =
    form.settings?.email_verification_mode ||
    (form.settings?.collect_email ? "otp" : "none")

  // Collect Email State
  const [respondentEmail, setRespondentEmail] = React.useState("")
  const [respondentEmailError, setRespondentEmailError] = React.useState<string | null>(null)

  // Mode 'login' State
  const [userEmail, setUserEmail] = React.useState<string | null>(null)
  const [isCheckingAuth, setIsCheckingAuth] = React.useState<boolean>(verificationMode === "login")

  // Mode 'otp' State
  const [otpEmailInput, setOtpEmailInput] = React.useState("")
  const [otpCodeInput, setOtpCodeInput] = React.useState("")
  const [isOtpSent, setIsOtpSent] = React.useState(false)
  const [isOtpSending, setIsOtpSending] = React.useState(false)
  const [isOtpVerifying, setIsOtpVerifying] = React.useState(false)
  const [isOtpVerified, setIsOtpVerified] = React.useState(false)
  const [otpVerifiedEmail, setOtpVerifiedEmail] = React.useState("")
  const [otpError, setOtpError] = React.useState<string | null>(null)
  const [otpSuccessMsg, setOtpSuccessMsg] = React.useState<string | null>(null)

  // Submissions result & offline state
  const [submissionResult, setSubmissionResult] = React.useState<SubmissionResult | null>(null)
  const [wasOfflineSubmission, setWasOfflineSubmission] = React.useState(false)
  const conversationalMode = Boolean(form.settings?.conversational_mode)
  const [conversationalIndex, setConversationalIndex] = React.useState(0)
  const isOnline = React.useSyncExternalStore(subscribeOnline, readOnline, serverOnline)

  const { language, setLanguage } = useLanguage()

  // Offline queue auto-sync listener
  React.useEffect(() => {
    const handleOnline = async () => {
      try {
        const queueRaw = localStorage.getItem("formsetu_offline_queue")
        if (!queueRaw) return
        const queue = JSON.parse(queueRaw)
        if (Array.isArray(queue) && queue.length > 0) {
          const remaining = []
          for (const item of queue) {
            try {
              const res = await fetch(`/api/forms/${item.formSlug || item.formId}/submit`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(item.payload),
              })
              if (!res.ok) remaining.push(item)
            } catch {
              remaining.push(item)
            }
          }
          if (remaining.length > 0) {
            localStorage.setItem("formsetu_offline_queue", JSON.stringify(remaining))
          } else {
            localStorage.removeItem("formsetu_offline_queue")
          }
        }
      } catch (e) {
        console.warn("Offline sync error:", e)
      }
    }

    window.addEventListener("online", handleOnline)
    if (navigator.onLine) void handleOnline()
    return () => {
      window.removeEventListener("online", handleOnline)
    }
  }, [])

  const sections = React.useMemo(() => parseSections(questions), [questions])
  const totalSections = sections.length
  const safeSectionIndex = Math.min(currentSectionIndex, Math.max(0, totalSections - 1))
  const currentSection = sections[safeSectionIndex] || { questions: [] }

  // Password Protection Gate State
  const [isPasswordVerified, setIsPasswordVerified] = React.useState<boolean>(
    !Boolean(form.settings?.password_hash)
  )
  const [passwordInput, setPasswordInput] = React.useState("")
  const [passwordError, setPasswordError] = React.useState<string | null>(null)
  const [isVerifyingPassword, setIsVerifyingPassword] = React.useState(false)

  // Check Supabase session client-side on mount for mode 'login' (and pre-fill fallback)
  React.useEffect(() => {
    async function checkAuth() {
      try {
        const supabase = createClient()
        const {
          data: { session },
        } = await supabase.auth.getSession()
        if (session?.user?.email) {
          setUserEmail(session.user.email)
          setRespondentEmail(session.user.email)
        } else {
          setUserEmail(null)
        }
      } catch (err) {
        console.error("Error fetching session user:", err)
        setUserEmail(null)
      } finally {
        setIsCheckingAuth(false)
      }
    }
    checkAuth()
  }, [verificationMode])

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault()
    const cleanEmail = otpEmailInput.trim().toLowerCase()
    if (!cleanEmail) {
      setOtpError("Please enter your email address")
      return
    }
    const result = z.string().email().safeParse(cleanEmail)
    if (!result.success) {
      setOtpError("Please enter a valid email address")
      return
    }
    setIsOtpSending(true)
    setOtpError(null)
    setOtpSuccessMsg(null)
    try {
      const res = await fetch(`/api/forms/${form.slug || form.id}/send-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || "Failed to send verification code")
      }
      setIsOtpSent(true)
      setOtpSuccessMsg(`Verification code sent to ${cleanEmail}`)
    } catch (caughtError) {
    const err = caughtError instanceof Error ? caughtError : new Error("Operation failed")
      setOtpError(err.message || "Failed to send verification code")
    } finally {
      setIsOtpSending(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    const cleanEmail = otpEmailInput.trim().toLowerCase()
    const cleanCode = otpCodeInput.trim()
    if (!cleanCode) {
      setOtpError("Please enter the 6-digit verification code")
      return
    }
    setIsOtpVerifying(true)
    setOtpError(null)
    try {
      const res = await fetch(`/api/forms/${form.slug || form.id}/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanEmail, code: cleanCode }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || "Invalid verification code")
      }
      setIsOtpVerified(true)
      setOtpVerifiedEmail(cleanEmail)
      setRespondentEmail(cleanEmail)
    } catch (caughtError) {
    const err = caughtError instanceof Error ? caughtError : new Error("Operation failed")
      setOtpError(err.message || "Invalid or expired code")
    } finally {
      setIsOtpVerifying(false)
    }
  }

  const validateRespondentEmail = (emailStr: string): string | null => {
    if (verificationMode === "login") return null
    if (!form.settings?.collect_email && verificationMode === "none") return null
    const trimmed = (emailStr || "").trim()
    if (!trimmed) {
      return "Email address is required"
    }
    const result = z.string().email().safeParse(trimmed)
    if (!result.success) {
      return "Please enter a valid email address"
    }
    return null
  }

  const {
    control,
    handleSubmit,
    setValue,
    getValues,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitting },
  } = useForm<Answers>({
    mode: "onChange",
    defaultValues: questions.reduce((acc, q) => {
      if (q.type !== "section_break") {
        acc[q.id] = q.type === "checkbox" ? [] : ""
      }
      return acc
    }, {} as Answers),
  })

  const answers = useWatch({ control })

  const activeQuestions = React.useMemo(() => {
    return questions.filter((q) => q.type !== "section_break" && evaluateRules(q, answers))
  }, [questions, answers])

  const safeConversationalIndex = Math.min(
    conversationalIndex,
    Math.max(0, activeQuestions.length - 1)
  )
  const currentConversationalQuestion = activeQuestions[safeConversationalIndex]

  const theme = form.settings?.theme || {}
  const containerStyle: React.CSSProperties = {
    backgroundColor: theme.backgroundColor || undefined,
    fontFamily: theme.fontFamily ? `${theme.fontFamily}, sans-serif` : undefined,
    color: theme.textColor || undefined,
  }

  const handleNextSection = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault()
      e.stopPropagation()
    }

    const currentAnswers = getValues()
    let hasSectionError = false

    if (safeSectionIndex === 0 && form.settings?.collect_email) {
      const emailErr = validateRespondentEmail(respondentEmail)
      if (emailErr) {
        setRespondentEmailError(emailErr)
        hasSectionError = true
      } else {
        setRespondentEmailError(null)
      }
    }

    const visibleQuestionsInCurrentSection = currentSection.questions.filter((q) =>
      evaluateRules(q, currentAnswers)
    )

    visibleQuestionsInCurrentSection.forEach((q) => {
      const err = validateQuestion(q, currentAnswers)
      if (err) {
        setError(q.id, { type: "manual", message: err })
        hasSectionError = true
      } else {
        clearErrors(q.id)
      }
    })

    if (!hasSectionError) {
      setCurrentSectionIndex((prev) => Math.min(totalSections - 1, prev + 1))
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" })
      }
    }
  }

  const handlePrevSection = () => {
    setCurrentSectionIndex((prev) => Math.max(0, prev - 1))
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  // Clear answers of questions that become hidden after previously being visible/answered
  React.useEffect(() => {
    questions.forEach((q) => {
      const visible = evaluateRules(q, answers)
      if (!visible) {
        const currentVal = answers[q.id]
        const emptyVal = q.type === "checkbox" ? [] : ""
        const isAnswered = Array.isArray(currentVal)
          ? currentVal.length > 0
          : currentVal !== "" && currentVal !== undefined && currentVal !== null
        if (isAnswered) {
          setValue(q.id, emptyVal, { shouldValidate: true })
        }
      }
    })
  }, [answers, questions, setValue])

  const handleVerifyPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passwordInput) return
    setIsVerifyingPassword(true)
    setPasswordError(null)
    try {
      const res = await fetch(`/api/forms/${form.slug || form.id}/verify-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        throw new Error(data.error || "Incorrect password")
      }
      setIsPasswordVerified(true)
    } catch (caughtError) {
    const err = caughtError instanceof Error ? caughtError : new Error("Operation failed")
      setPasswordError(err.message || "Incorrect password")
    } finally {
      setIsVerifyingPassword(false)
    }
  }

  if (!isPasswordVerified) {
    if (conversationalMode) {
      return (
        <div
          data-testid="conversational-password-step"
          className="min-h-screen flex flex-col justify-between bg-background text-foreground"
          style={containerStyle}
        >
          {/* Top Header */}
          <header className="w-full max-w-3xl mx-auto px-6 py-6 flex items-center justify-between border-b border-border/40">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary font-bold text-sm border border-primary/20">
                BF
              </div>
              <span className="font-semibold text-base tracking-tight truncate max-w-[200px] sm:max-w-xs">
                {form.title}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs px-3 py-1 rounded-full bg-primary/10 text-primary font-semibold border border-primary/20 shadow-sm">
                Step 0 • Password Gate
              </span>
              <LanguageToggle />
            </div>
          </header>

          {/* Center Stage */}
          <main className="flex-1 flex items-center justify-center p-6">
            <div className="w-full max-w-md space-y-6">
              <div className="space-y-3 text-center">
                <div className="mx-auto inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary shadow-inner border border-primary/20 ring-4 ring-primary/5">
                  <Lock className="h-8 w-8" />
                </div>
                <div className="space-y-1.5">
                  <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                    Password Protected Form
                  </h1>
                  <p className="text-muted-foreground text-sm leading-relaxed max-w-sm mx-auto">
                    This form is presented in conversational mode. Enter the access password to start answering questions.
                  </p>
                </div>
              </div>

              <form onSubmit={handleVerifyPassword} className="space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold text-muted-foreground">Access Password</Label>
                  <PasswordInput
                    data-testid="conversational-password-input"
                    placeholder="Enter password"
                    value={passwordInput}
                    onChange={(e) => {
                      setPasswordInput(e.target.value)
                      setPasswordError(null)
                    }}
                    autoFocus
                    required
                    className="h-12 text-base px-4 border-2 focus-visible:ring-primary/20 rounded-xl"
                  />
                  {passwordError && (
                    <p data-testid="conversational-password-error" className="text-xs text-destructive font-medium pt-1">
                      {passwordError}
                    </p>
                  )}
                </div>

                <Button
                  type="submit"
                  data-testid="conversational-unlock-btn"
                  disabled={isVerifyingPassword}
                  className="w-full h-12 text-base font-semibold rounded-xl shadow-lg hover:shadow-primary/20 transition-all flex items-center justify-center gap-2"
                >
                  {isVerifyingPassword ? (
                    <Loader2 className="h-5 w-5 animate-spin" />
                  ) : (
                    <>
                      <span>Unlock & Begin</span>
                      <span className="text-xs opacity-80 border border-primary-foreground/30 px-1.5 py-0.5 rounded font-mono">↵</span>
                    </>
                  )}
                </Button>
              </form>
            </div>
          </main>

          {/* Footer */}
          <footer className="w-full max-w-3xl mx-auto px-6 py-4 flex items-center justify-between text-xs text-muted-foreground border-t border-border/40">
            <span>Conversational Experience</span>
            <span>Press <strong>Enter ↵</strong> to proceed</span>
          </footer>
        </div>
      )
    }

    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <Card data-testid="password-gate" className="max-w-md w-full p-8 space-y-6 border-border shadow-lg text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Lock className="h-6 w-6" />
          </div>
          <div className="space-y-2">
            <h2 className="text-2xl font-bold text-foreground">Password Protected</h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              This form requires a password to view and submit answers.
            </p>
          </div>

          <form onSubmit={handleVerifyPassword} className="space-y-4 text-left">
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold">Form Password</Label>
              <PasswordInput
                placeholder="Enter password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value)
                  setPasswordError(null)
                }}
                required
                className="w-full"
              />
              {passwordError && (
                <p className="text-xs text-destructive font-medium pt-1">
                  {passwordError}
                </p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isVerifyingPassword}
              className="w-full font-semibold"
            >
              {isVerifyingPassword && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Unlock Form
            </Button>
          </form>
        </Card>
      </div>
    )
  }

  const onSubmit = async (data: Answers) => {
    if (!conversationalMode && safeSectionIndex < totalSections - 1) {
      return
    }

    let firstErrorSectionIndex = -1
    let hasAnyError = false

    if (form.settings?.collect_email) {
      const emailErr = validateRespondentEmail(respondentEmail)
      if (emailErr) {
        setRespondentEmailError(emailErr)
        hasAnyError = true
        firstErrorSectionIndex = 0
      } else {
        setRespondentEmailError(null)
      }
    }

    questions.forEach((q) => {
      if (q.type !== "section_break" && evaluateRules(q, data)) {
        const err = validateQuestion(q, data)
        if (err) {
          setError(q.id, { type: "manual", message: err })
          hasAnyError = true
          if (firstErrorSectionIndex === -1) {
            const secIdx = sections.findIndex((sec) =>
              sec.questions.some((item) => item.id === q.id)
            )
            if (secIdx !== -1) {
              firstErrorSectionIndex = secIdx
            }
          }
        }
      }
    })

    if (hasAnyError) {
      if (firstErrorSectionIndex !== -1) {
        setCurrentSectionIndex(firstErrorSectionIndex)
        if (typeof window !== "undefined") {
          window.scrollTo({ top: 0, behavior: "smooth" })
        }
      }
      return
    }

    // Filter out answers for hidden questions or section_break items
    const visibleAnswers: Answers = {}
    questions.forEach((q) => {
      if (q.type !== "section_break" && evaluateRules(q, data)) {
        visibleAnswers[q.id] = data[q.id]
      }
    })

    const payload: { answers: Answers; respondent_email?: string; idempotency_key?: string } = { answers: visibleAnswers }
    if (verificationMode === "login" && userEmail) {
      payload.respondent_email = userEmail
    } else if (verificationMode === "otp" && otpVerifiedEmail) {
      payload.respondent_email = otpVerifiedEmail
    } else if (form.settings?.collect_email && respondentEmail) {
      payload.respondent_email = respondentEmail.trim()
    }

    const serializedPayload = JSON.stringify(payload)
    if (submissionAttempt.current?.payload !== serializedPayload) {
      submissionAttempt.current = { key: crypto.randomUUID(), payload: serializedPayload }
    }
    payload.idempotency_key = submissionAttempt.current.key
    setSubmitError(null)

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      try {
        const queueRaw = localStorage.getItem("formsetu_offline_queue")
        const queue = queueRaw ? JSON.parse(queueRaw) : []
        queue.push({ formSlug: form.slug, formId: form.id, payload, timestamp: Date.now() })
        localStorage.setItem("formsetu_offline_queue", JSON.stringify(queue))
        setWasOfflineSubmission(true)
        setSubmissionsCount((prev) => prev + 1)
        setSubmitted(true)
        return
      } catch (e) {
        console.error("Local queue storage error:", e)
      }
    }

    try {
      const res = await fetch(`/api/forms/${form.slug || form.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      const resData = await res.json().catch(() => ({}))

      if (!res.ok) {
        throw new Error(resData.error || "Failed to submit response")
      }

      setSubmissionResult(resData)
      setWasOfflineSubmission(false)
      setSubmissionsCount((prev) => prev + 1)
      setSubmitted(true)
    } catch (caughtError) {
    const err = caughtError instanceof Error ? caughtError : new Error("Operation failed")
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        try {
          const queueRaw = localStorage.getItem("formsetu_offline_queue")
          const queue = queueRaw ? JSON.parse(queueRaw) : []
          queue.push({ formSlug: form.slug, formId: form.id, payload, timestamp: Date.now() })
          localStorage.setItem("formsetu_offline_queue", JSON.stringify(queue))
          setWasOfflineSubmission(true)
          setSubmissionsCount((prev) => prev + 1)
          setSubmitted(true)
          return
        } catch {}
      }
      console.error("Submission error:", err)
      setSubmitError(err.message || "Something went wrong. Please try again.")
    }
  }

  const onError = (formErrors: FieldErrors<Answers>) => {
    const firstErrorQuestionId = Object.keys(formErrors)[0]
    if (firstErrorQuestionId) {
      const errorSectionIdx = sections.findIndex((sec) =>
        sec.questions.some((q) => q.id === firstErrorQuestionId)
      )
      if (errorSectionIdx !== -1 && errorSectionIdx !== safeSectionIndex) {
        setCurrentSectionIndex(errorSectionIdx)
        if (typeof window !== "undefined") {
          window.scrollTo({ top: 0, behavior: "smooth" })
        }
      }
    }
  }

  const handleResetForm = () => {
    // 1. Reset react-hook-form fields
    reset(
      questions.reduce((acc, q) => {
        if (q.type !== "section_break") {
          acc[q.id] = q.type === "checkbox" ? [] : ""
        }
        return acc
      }, {} as Answers)
    )

    // 2. Reset multi-step navigation
    setCurrentSectionIndex(0)

    // 3. Clear email state
    setRespondentEmail(verificationMode === "login" && userEmail ? userEmail : "")
    setRespondentEmailError(null)

    // 4. Clear OTP state
    setOtpEmailInput("")
    setOtpCodeInput("")
    setIsOtpSent(false)
    setIsOtpSending(false)
    setIsOtpVerifying(false)
    setIsOtpVerified(false)
    setOtpVerifiedEmail("")
    setOtpError(null)
    setOtpSuccessMsg(null)

    // 5. Clear submission state
    setSubmitError(null)
    setSubmitted(false)

    // 6. Scroll to top
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" })
    }
  }

  // Response limit check for "Submit another response" button
  const rawLimit = form.settings?.response_limit
  const responseLimitNum =
    rawLimit !== undefined && rawLimit !== null && rawLimit !== ""
      ? Number(rawLimit)
      : null
  const currentTotalResponses = initialResponseCount + submissionsCount
  const isLimitReached =
    responseLimitNum !== null &&
    !isNaN(responseLimitNum) &&
    responseLimitNum > 0 &&
    currentTotalResponses >= responseLimitNum

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <Card className="max-w-md w-full p-8 text-center space-y-4 border-border shadow-lg">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-success/10 text-success">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h2 className="text-2xl font-bold text-foreground">Thank you!</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Your response has been recorded.
          </p>

          {wasOfflineSubmission && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-300 rounded-lg text-xs flex items-center gap-2 text-left">
              <WifiOff className="w-4 h-4 shrink-0" />
              <span>
                <strong>Saved offline.</strong> Your response has been queued locally and will sync automatically once internet access is restored.
              </span>
            </div>
          )}

          {submissionResult?.certificateUrl && (
            <div className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-500/20 rounded-xl space-y-2 text-left">
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-sm">
                <Award className="w-4 h-4 text-emerald-600" />
                <span>Completion Certificate</span>
              </div>
              <p className="text-xs text-muted-foreground">
                An official certificate of completion has been generated for your submission.
              </p>
              <a
                href={submissionResult.certificateUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-full px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors shadow-sm"
              >
                Download Official Certificate (PDF)
              </a>
            </div>
          )}

          {submissionResult?.personaReport && (
            <div className="p-4 bg-purple-50 dark:bg-purple-950/30 border border-purple-500/20 rounded-xl space-y-2 text-left">
              <div className="flex items-center gap-2 text-purple-700 dark:text-purple-300 font-semibold text-sm">
                <Sparkles className="w-4 h-4 text-purple-600" />
                <span>AI Persona Feedback</span>
              </div>
              <p className="text-xs text-foreground/90 whitespace-pre-line leading-relaxed font-sans">
                {submissionResult.personaReport}
              </p>
            </div>
          )}

          {isLimitReached ? (
            <div className="pt-2 text-xs text-muted-foreground border-t border-border">
              This form has reached its response limit and is no longer accepting further responses.
            </div>
          ) : (
            <div className="pt-2">
              <Button
                type="button"
                onClick={handleResetForm}
                variant="outline"
                className="w-full font-semibold border-border"
              >
                Submit another response
              </Button>
            </div>
          )}
        </Card>
      </div>
    )
  }

  const answeredCount = Object.keys(answers).filter(
    (k) => answers[k] && (!Array.isArray(answers[k]) || answers[k].length > 0)
  ).length
  const progressPercent = Math.min(
    100,
    Math.round((answeredCount / Math.max(1, questions.length)) * 100)
  )
  const estRemainingMins = Math.max(
    1,
    Math.ceil((questions.length - answeredCount) * 0.3)
  )

  return (
    <div className="min-h-screen bg-background py-12 px-4 sm:px-6" style={containerStyle}>
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Language selector & Offline notice top bar */}
        <div className="flex items-center justify-between">
          <div>
            {!isOnline && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                <WifiOff className="w-3.5 h-3.5" /> Offline Mode (auto-sync enabled)
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Select value={language} onValueChange={(val) => setLanguage(val as typeof language)}>
              <SelectTrigger aria-label="Form language" className="h-8 text-xs bg-card border-border w-[140px] gap-1.5 shadow-sm">
                <Globe className="w-3.5 h-3.5 text-muted-foreground" />
                <SelectValue placeholder="Language" />
              </SelectTrigger>
              <SelectContent>
                {SUPPORTED_LANGUAGES.map((lang) => (
                  <SelectItem key={lang.code} value={lang.code} className="text-xs">
                    {lang.nativeName} ({lang.name})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Dynamic Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            <span>
              {conversationalMode
                ? `Question ${safeConversationalIndex + 1} of ${activeQuestions.length} (${Math.round(((safeConversationalIndex + 1) / Math.max(1, activeQuestions.length)) * 100)}%)`
                : totalSections > 1
                ? `Step ${safeSectionIndex + 1} of ${totalSections} (${progressPercent}%)`
                : `${progressPercent}% Completed`}
            </span>
            <span className="text-[11px] font-normal lowercase text-muted-foreground">
              ~{estRemainingMins} min left
            </span>
          </div>
          <div className="h-2 w-full bg-muted rounded-full overflow-hidden shadow-inner">
            <div
              className="h-full bg-primary transition-all duration-300 ease-in-out"
              style={{
                width: conversationalMode
                  ? `${Math.round(((safeConversationalIndex + 1) / Math.max(1, activeQuestions.length)) * 100)}%`
                  : totalSections > 1
                  ? `${((safeSectionIndex + 1) / totalSections) * 100}%`
                  : `${progressPercent}%`,
              }}
            />
          </div>
        </div>

        {/* Form Title & Description Header Card */}
        <Card className="p-8 border-border shadow-sm space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 flex-1">
              {conversationalMode && (
                <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-primary bg-primary/10 px-2.5 py-0.5 rounded border border-primary/20">
                  Conversational Mode
                </span>
              )}
              <h1 className="text-3xl font-bold text-foreground tracking-tight">
                {form.title}
              </h1>
            </div>
            <LanguageToggle className="shrink-0" />
          </div>
          {form.description && (
            <p className="text-muted-foreground leading-relaxed text-sm">
              {form.description}
            </p>
          )}

          {/* Verified Badges */}
          {verificationMode === "login" && userEmail && (
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-success/10 border border-success/20 text-success text-xs font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                <span>Verified as: <strong className="font-semibold">{userEmail}</strong> ✓</span>
              </div>
            </div>
          )}

          {verificationMode === "otp" && isOtpVerified && (
            <div className="pt-2">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-success/10 border border-success/20 text-success text-xs font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                <span>Verified email: <strong className="font-semibold">{otpVerifiedEmail}</strong> ✓</span>
              </div>
            </div>
          )}
        </Card>

        {/* Loading Spinner for Auth Check */}
        {verificationMode === "login" && isCheckingAuth && (
          <div className="flex items-center justify-center p-8 space-x-2 text-muted-foreground text-sm">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <span>Checking account status...</span>
          </div>
        )}

            {/* MODE 'login' Gate: Unauthenticated User */}
            {verificationMode === "login" && !isCheckingAuth && !userEmail && (
              <Card className="p-8 border-border shadow-sm text-center space-y-4">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Lock className="h-6 w-6" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold text-foreground">Please log in to respond to this form</h3>
                  <p className="text-sm text-muted-foreground max-w-md mx-auto leading-relaxed">
                    This form requires respondents to be logged into a FormSetu account to verify their identity.
                  </p>
                </div>
            <div className="pt-2">
              <Button asChild className="px-6 font-semibold">
                <Link
                  href={`/login?returnTo=${encodeURIComponent(
                    typeof window !== "undefined"
                      ? window.location.pathname + window.location.search
                      : ""
                  )}`}
                >
                  Log in
                </Link>
              </Button>
            </div>
          </Card>
        )}

        {/* MODE 'otp' Gate: Unverified Email */}
        {verificationMode === "otp" && !isOtpVerified && (
          <Card className="p-6 border-border shadow-sm space-y-4">
            <div className="space-y-1">
              <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                <Mail className="h-4 w-4 text-primary" /> Email Verification Required
              </h3>
              <p className="text-xs text-muted-foreground">
                Please verify your email address to unlock and respond to this form.
              </p>
            </div>

            {!isOtpSent ? (
              <form onSubmit={handleSendOtp} className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="otp-email-input" className="text-xs font-semibold">
                    Your Email Address
                  </Label>
                  <Input
                    id="otp-email-input"
                    type="email"
                    placeholder="name@example.com"
                    value={otpEmailInput}
                    onChange={(e) => {
                      setOtpEmailInput(e.target.value)
                      setOtpError(null)
                    }}
                    required
                  />
                </div>
                {otpError && <p className="text-xs font-medium text-destructive">{otpError}</p>}
                <Button type="submit" size="sm" disabled={isOtpSending} className="w-full sm:w-auto font-semibold">
                  {isOtpSending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Send Code
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-3">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <Label htmlFor="otp-code-input" className="text-xs font-semibold">
                      Enter 6-Digit Code
                    </Label>
                    <button
                      type="button"
                      onClick={() => {
                        setIsOtpSent(false)
                        setOtpError(null)
                        setOtpSuccessMsg(null)
                      }}
                      className="text-xs text-primary hover:underline font-medium"
                    >
                      Change email ({otpEmailInput})
                    </button>
                  </div>
                  <Input
                    id="otp-code-input"
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    value={otpCodeInput}
                    onChange={(e) => {
                      setOtpCodeInput(e.target.value)
                      setOtpError(null)
                    }}
                    className="text-center font-mono tracking-widest text-lg"
                    required
                  />
                </div>
                {otpSuccessMsg && (
                  <p className="text-xs font-medium text-success">
                    {otpSuccessMsg}
                  </p>
                )}
                {otpError && <p className="text-xs font-medium text-destructive">{otpError}</p>}
                <div className="flex gap-2 pt-1">
                  <Button type="submit" size="sm" disabled={isOtpVerifying} className="flex-1 sm:flex-none font-semibold">
                    {isOtpVerifying && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Verify Code
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => handleSendOtp()}
                    disabled={isOtpSending}
                  >
                    Resend Code
                  </Button>
                </div>
              </form>
            )}
          </Card>
        )}

        {/* Questions Form — Only visible when email requirement is satisfied */}
        {((verificationMode === "none") ||
          (verificationMode === "login" && userEmail) ||
          (verificationMode === "otp" && isOtpVerified)) && (
          <>
            {/* Section Header Card (if section break header exists for current section) */}
            {currentSection.header && (
              <Card className="p-6 border-border shadow-sm bg-card space-y-2 border-l-4 border-l-primary">
                <h2 className="text-xl font-bold text-foreground">
                  {currentSection.header.title || "Untitled Section"}
                </h2>
                {currentSection.header.description && (
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    {currentSection.header.description}
                  </p>
                )}
              </Card>
            )}

            {/* Questions Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                if (!conversationalMode && safeSectionIndex < totalSections - 1) {
                  return
                }
                handleSubmit(onSubmit, onError)(e)
              }}
              onKeyDown={(e) => {
                if (conversationalMode) {
                  if (e.key === "Enter") {
                    const target = e.target as HTMLElement
                    if (target.tagName !== "TEXTAREA") {
                      e.preventDefault()
                      if (safeConversationalIndex < activeQuestions.length - 1) {
                        if (currentConversationalQuestion) {
                          const err = validateQuestion(currentConversationalQuestion, answers)
                          if (err) {
                            setError(currentConversationalQuestion.id, { type: "manual", message: err })
                            return
                          }
                        }
                        setConversationalIndex((prev) =>
                          Math.min(activeQuestions.length - 1, prev + 1)
                        )
                      } else {
                        handleSubmit(onSubmit, onError)(e)
                      }
                    }
                  }
                } else if (e.key === "Enter" && safeSectionIndex < totalSections - 1) {
                  const target = e.target as HTMLElement
                  if (target.tagName !== "TEXTAREA") {
                    e.preventDefault()
                    handleNextSection()
                  }
                }
              }}
              className="space-y-6"
            >

          {/* Respondent Email Field (only when NOT in 'login' mode, and either collect_email is true or mode is 'otp') */}
          {verificationMode !== "login" && (form.settings?.collect_email || verificationMode === "otp") && (!conversationalMode ? safeSectionIndex === 0 : safeConversationalIndex === 0) && (
            <Card className="p-6 border-border shadow-sm space-y-3">
              <div>
                <Label htmlFor="respondent-email" className="text-base font-semibold text-foreground flex items-center gap-1">
                  <span>Your email</span>
                  <span className="text-destructive font-bold" title="Required">*</span>
                </Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  We&apos;ll send you a copy of your response
                </p>
              </div>
              <Input
                id="respondent-email"
                type="email"
                value={respondentEmail}
                onChange={(e) => {
                  setRespondentEmail(e.target.value)
                  if (respondentEmailError) setRespondentEmailError(null)
                }}
                placeholder="name@example.com"
                className="w-full"
              />
              {respondentEmailError && (
                <p className="text-xs text-destructive font-medium">
                  {respondentEmailError}
                </p>
              )}
            </Card>
          )}

          {(conversationalMode
            ? (currentConversationalQuestion ? [currentConversationalQuestion] : [])
            : currentSection.questions
          ).map((question) => {
            if (!evaluateRules(question, answers)) {
              return null
            }

            return (
              <Card key={question.id} className="p-6 border-border shadow-sm space-y-4">
                <div>
                  <Label className="text-base font-semibold text-foreground flex items-center gap-1">
                    <span>{question.title || "Untitled Question"}</span>

                    {question.required && (
                      <span className="text-destructive font-bold" title="Required">
                        *
                      </span>
                    )}
                  </Label>
                  {question.description && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {question.description}
                    </p>
                  )}
                </div>

                {/* Input field based on type */}
                <div>
                  <Controller
                    name={question.id}
                    control={control}
                    rules={{
                      validate: (val) => {
                        const err = validateQuestion(question, { ...answers, [question.id]: val })
                        return err || true
                      },
                    }}

                  render={({ field }) => {
                    switch (question.type) {
                      case "short_text": {
                        const maxChars =
                          question.settings?.maxChars ??
                          question.settings?.maxCharacterCount ??
                          question.settings?.max_chars
                        const val = typeof field.value === "string" ? field.value : ""
                        const charCount = val.length
                        const hasMaxChars = typeof maxChars === "number" && maxChars > 0
                        const isMaxCharsLimit = hasMaxChars && charCount >= maxChars

                        return (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <Input
                                {...field}
                                value={val}
                                maxLength={hasMaxChars ? maxChars : undefined}
                                onChange={(e) => {
                                  let newValue = e.target.value
                                  if (hasMaxChars && newValue.length > maxChars) {
                                    newValue = newValue.slice(0, maxChars)
                                  }
                                  field.onChange(newValue)
                                }}
                                placeholder={question.settings?.placeholder || "Your answer"}
                                className="w-full"
                              />
                              <VoiceInputButton
                                currentValue={val}
                                onTranscript={(transcript) => field.onChange(transcript)}
                              />
                            </div>
                            {hasMaxChars && (
                              <div className="flex justify-end text-xs">
                                <span
                                  className={
                                    isMaxCharsLimit
                                      ? "text-destructive font-medium"
                                      : "text-muted-foreground"
                                  }
                                >
                                  {charCount} / {maxChars}
                                </span>
                              </div>
                            )}
                          </div>
                        )
                      }

                      case "long_text": {
                        const maxChars =
                          question.settings?.maxChars ??
                          question.settings?.maxCharacterCount ??
                          question.settings?.max_chars
                        const val = typeof field.value === "string" ? field.value : ""
                        const charCount = val.length
                        const hasMaxChars = typeof maxChars === "number" && maxChars > 0
                        const isMaxCharsLimit = hasMaxChars && charCount >= maxChars

                        return (
                          <div className="space-y-1.5">
                            <div className="relative">
                              <Textarea
                                {...field}
                                value={val}
                                maxLength={hasMaxChars ? maxChars : undefined}
                                onChange={(e) => {
                                  let newValue = e.target.value
                                  if (hasMaxChars && newValue.length > maxChars) {
                                    newValue = newValue.slice(0, maxChars)
                                  }
                                  field.onChange(newValue)
                                }}
                                placeholder={question.settings?.placeholder || "Your answer"}
                                rows={4}
                                className="w-full resize-y pr-10"
                              />
                              <div className="absolute top-2 right-2">
                                <VoiceInputButton
                                  currentValue={val}
                                  onTranscript={(transcript) => field.onChange(transcript)}
                                />
                              </div>
                            </div>
                            {hasMaxChars && (
                              <div className="flex justify-end text-xs">
                                <span
                                  className={
                                    isMaxCharsLimit
                                      ? "text-destructive font-medium"
                                      : "text-muted-foreground"
                                  }
                                >
                                  {charCount} / {maxChars}
                                </span>
                              </div>
                            )}
                          </div>
                        )
                      }




                      case "multiple_choice":
                        return (
                          <RadioGroup
                            value={typeof field.value === "string" ? field.value : ""}
                            onValueChange={field.onChange}
                            className="space-y-2"
                          >
                            {question.options?.map((opt, idx) => (
                              <div
                                key={idx}
                                className="flex items-center space-x-3 rounded-md border border-transparent p-2 hover:bg-accent/40"
                              >
                                <RadioGroupItem
                                  value={opt}
                                  id={`${question.id}-${idx}`}
                                />
                                <Label
                                  htmlFor={`${question.id}-${idx}`}
                                  className="text-sm font-normal cursor-pointer flex-1"
                                >
                                  {opt}
                                </Label>
                              </div>
                            ))}
                          </RadioGroup>
                        )

                      case "checkbox": {
                        const currentValues: string[] = Array.isArray(field.value)
                          ? field.value
                          : []
                        const maxSelect = question.settings?.maxSelect
                        const isMaxReached =
                          typeof maxSelect === "number" &&
                          maxSelect > 0 &&
                          currentValues.length >= maxSelect

                        return (
                          <div className="space-y-2">
                            {question.options?.map((opt, idx) => {
                              const isChecked = currentValues.includes(opt)
                              const isDisabled = !isChecked && isMaxReached

                              return (
                                <div
                                  key={`${question.id}-opt-${idx}`}
                                  className="flex items-center space-x-3 rounded-md border border-transparent p-2 hover:bg-accent/40"
                                >
                                  <Checkbox
                                    id={`${question.id}-opt-${idx}`}
                                    checked={isChecked}
                                    disabled={isDisabled}
                                    onCheckedChange={(checkedState) => {
                                      let updated: string[]
                                      if (checkedState === true) {
                                        if (isDisabled) return
                                        updated = currentValues.includes(opt)
                                          ? currentValues
                                          : [...currentValues, opt]
                                      } else {
                                        updated = currentValues.filter(
                                          (v) => v !== opt
                                        )
                                      }
                                      field.onChange(updated)
                                    }}
                                  />
                                  <Label
                                    htmlFor={`${question.id}-opt-${idx}`}
                                    className={`text-sm font-normal flex-1 ${
                                      isDisabled
                                        ? "cursor-not-allowed opacity-50"
                                        : "cursor-pointer"
                                    }`}
                                  >
                                    {opt}
                                  </Label>
                                </div>
                              )
                            })}
                            {isMaxReached && (
                              <p className="text-xs text-amber-600 dark:text-amber-400 font-medium pt-1">
                                Maximum of {maxSelect} options selected
                              </p>
                            )}
                          </div>
                        )
                      }


                      case "dropdown":
                        return (
                          <Select
                            value={typeof field.value === "string" ? field.value : ""}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger className="w-full">
                              <SelectValue placeholder="Select an option" />
                            </SelectTrigger>
                            <SelectContent>
                              {question.options?.map((opt, idx) => (
                                <SelectItem key={idx} value={opt}>
                                  {opt}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )

                      case "file_upload":
                        return (
                          <FileUploadField
                            formId={form.id}
                            question={question}
                            field={field}
                          />
                        )

                      case "signature":
                        return (
                          <SignatureCanvas
                            value={typeof field.value === "string" ? field.value : undefined}
                            onChange={field.onChange}
                          />
                        )

                      case "phone":
                        return (
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <span className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-md border border-input bg-muted text-foreground select-none shrink-0">
                                <span>🇮🇳</span>
                                <span>+91</span>
                              </span>
                              <Input
                                type="tel"
                                maxLength={10}
                                placeholder="9876543210"
                                value={typeof field.value === "string" ? field.value : ""}
                                onChange={(e) => {
                                  const digits = e.target.value.replace(/\D/g, "").slice(0, 10)
                                  field.onChange(digits)
                                }}
                                className="w-full tracking-wide text-base font-mono"
                              />
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              Enter 10-digit Indian mobile number
                            </p>
                          </div>
                        )

                      case "slot_booking":
                        return (
                          <SlotBookingPicker
                            formId={form.id}
                            questionId={question.id}
                            settings={question.settings}
                            value={typeof field.value === "string" || (field.value && typeof field.value === "object" && !Array.isArray(field.value)) ? field.value : undefined}
                            onChange={field.onChange}
                          />
                        )


                      default:
                        return (
                          <Input
                            {...field}
                            value={typeof field.value === "string" ? field.value : ""}
                            placeholder="Your answer"
                          />
                        )
                    }
                  }}
                />
              </div>

              {errors[question.id] && (
                <p className="text-xs text-destructive font-medium">
                  {errors[question.id]?.message as string}
                </p>
              )}
            </Card>
          )})}

          {submitError && (
            <div className="rounded-md bg-destructive/10 p-4 border border-destructive/20 text-sm text-destructive font-medium">
              {submitError}
            </div>
          )}

          {/* Navigation Controls */}
          <div className="flex items-center justify-between pt-4">
            {conversationalMode ? (
              <>
                {safeConversationalIndex > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    data-testid="conversational-prev-btn"
                    onClick={() => setConversationalIndex((prev) => Math.max(0, prev - 1))}
                    className="px-6 font-semibold"
                  >
                    ← Previous
                  </Button>
                ) : (
                  <div />
                )}

                {safeConversationalIndex < activeQuestions.length - 1 ? (
                  <Button
                    type="button"
                    size="lg"
                    data-testid="conversational-next-btn"
                    onClick={() => {
                      if (currentConversationalQuestion) {
                        const err = validateQuestion(currentConversationalQuestion, answers)
                        if (err) {
                          setError(currentConversationalQuestion.id, { type: "manual", message: err })
                          return
                        }
                      }
                      setConversationalIndex((prev) =>
                        Math.min(activeQuestions.length - 1, prev + 1)
                      )
                    }}
                    className="px-8 font-semibold shadow-md"
                  >
                    Next Question ↵
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    data-testid="conversational-submit-btn"
                    disabled={isSubmitting}
                    size="lg"
                    className="px-8 font-semibold shadow-md"
                  >
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Submit Response ✓
                  </Button>
                )}
              </>
            ) : (
              <>
                {safeSectionIndex > 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={handlePrevSection}
                    className="px-6 font-semibold"
                  >
                    Previous
                  </Button>
                ) : (
                  <div />
                )}

                {safeSectionIndex < totalSections - 1 ? (
                  <Button
                    type="button"
                    size="lg"
                    onClick={handleNextSection}
                    className="px-8 font-semibold"
                  >
                    Next
                  </Button>
                ) : (
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    size="lg"
                    className="px-8 font-semibold"
                  >
                    {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Submit
                  </Button>
                )}
              </>
            )}
          </div>
        </form>
      </>
    )}
  </div>
</div>
  )
}
