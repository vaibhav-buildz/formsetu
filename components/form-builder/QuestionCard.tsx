import type { QuestionSettings } from "@/types/forms"
import * as React from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Trash, ChevronDown, GripVertical, Split, Upload } from "lucide-react"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"

export interface QuestionRule {
  ifQuestionId: string
  operator: 'equals' | 'not_equals' | 'contains'
  value: string
  action: 'show' | 'hide'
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

interface QuestionCardProps {
  question: Question
  isSelected: boolean
  disabled?: boolean
  onSelect: (id: string) => void
  onUpdate: (id: string, updates: Partial<Question>) => void
  onDelete: (id: string) => void
}

const TYPE_LABELS: Record<string, string> = {
  short_text: "Short Text",
  long_text: "Long Text",
  multiple_choice: "Multiple Choice",
  checkbox: "Checkbox",
  dropdown: "Dropdown",
  file_upload: "File Upload",
  section_break: "Section Break",
  signature: "E-Signature",
  phone: "Indian Phone (+91)",
  slot_booking: "Slot Booking",
}


export function QuestionCard({
  question,
  isSelected,
  disabled = false,
  onSelect,
  onUpdate,
  onDelete,
}: QuestionCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: question.id, disabled })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const isOptionsType = ["multiple_choice", "checkbox", "dropdown"].includes(
    question.type
  )

  if (question.type === "section_break") {
    return (
      <div
        ref={setNodeRef}
        style={style}
        onClick={() => onSelect(question.id)}
        className={`relative mb-3 rounded-lg border-2 border-dashed bg-muted/30 p-4 transition-colors ${
          isDragging ? "opacity-50 z-10 shadow-lg" : ""
        } ${
          isSelected
            ? "border-primary ring-1 ring-primary"
            : "border-border hover:border-primary/50"
        } ${disabled ? "opacity-90" : ""}`}
      >
        <div className="flex items-start gap-2">
          <div
            className={`mt-1 flex h-8 w-6 items-center justify-center text-muted-foreground touch-none rounded ${
              disabled ? "cursor-not-allowed opacity-40" : "cursor-grab active:cursor-grabbing hover:text-foreground hover:bg-accent/50"
            } shrink-0`}
            {...(!disabled ? attributes : {})}
            {...(!disabled ? listeners : {})}
            onClick={(e) => e.stopPropagation()}
          >
            <GripVertical className="h-4 w-4" />
          </div>

          <div className="flex-1 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Split className="h-4 w-4 text-primary" />
                <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                  Section Break (Page Break)
                </span>
              </div>
              <Button
                disabled={disabled}
                variant="ghost"
                size="icon"
                className="text-muted-foreground hover:text-destructive shrink-0"
                onClick={(e) => {
                  e.stopPropagation()
                  onDelete(question.id)
                }}
              >
                <Trash className="h-4 w-4" />
                <span className="sr-only">Delete</span>
              </Button>
            </div>

            <div className="space-y-2">
              <Input
                disabled={disabled}
                value={question.title || ""}
                onChange={(e) => onUpdate(question.id, { title: e.target.value })}
                className="h-auto border-transparent bg-transparent px-2 py-1 text-base font-bold shadow-none hover:bg-accent/50 focus-visible:ring-0 focus-visible:bg-transparent disabled:opacity-100 placeholder:text-muted-foreground/60"
                placeholder="Section Title"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelect(question.id)
                }}
              />
              <Input
                disabled={disabled}
                value={question.description || ""}
                onChange={(e) => onUpdate(question.id, { description: e.target.value })}
                className="h-auto border-transparent bg-transparent px-2 py-1 text-sm shadow-none hover:bg-accent/50 focus-visible:ring-0 focus-visible:bg-transparent disabled:opacity-100 text-muted-foreground placeholder:text-muted-foreground/50"
                placeholder="Section Description (Optional)"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelect(question.id)
                }}
              />
            </div>
          </div>
        </div>
      </div>
    )
  }

  const displayTitle = question.title === "Untitled Question" ? "" : question.title || ""

  return (
    <div
      ref={setNodeRef}
      style={style}
      onClick={() => onSelect(question.id)}
      className={`relative mb-3 rounded-lg border bg-card p-4 transition-colors ${
        isDragging ? "opacity-50 z-10 shadow-lg" : ""
      } ${
        isSelected
          ? "border-primary ring-1 ring-primary"
          : "border-border hover:border-primary/50"
      } ${disabled ? "opacity-90" : ""}`}
    >
      <div className="flex items-start gap-2">
        <div
          className={`mt-1 flex h-8 w-6 items-center justify-center text-muted-foreground touch-none rounded ${
            disabled ? "cursor-not-allowed opacity-40" : "cursor-grab active:cursor-grabbing hover:text-foreground hover:bg-accent/50"
          } shrink-0`}
          {...(!disabled ? attributes : {})}
          {...(!disabled ? listeners : {})}
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="h-4 w-4" />
        </div>

        <div className="flex-1">
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="flex-1 space-y-2">
              <Input
                disabled={disabled}
                value={displayTitle}
                onChange={(e) => onUpdate(question.id, { title: e.target.value })}
                className="h-auto border-transparent bg-transparent px-2 py-1 text-base font-medium shadow-none hover:bg-accent/50 focus-visible:ring-0 focus-visible:bg-transparent disabled:opacity-100"
                placeholder="Untitled Question"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelect(question.id)
                }}
              />
              <div className="px-2 flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                  {TYPE_LABELS[question.type] || question.type}
                </span>
                {question.rules && question.rules.length > 0 && (
                  <span className="inline-flex items-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400 px-2 py-0.5 text-xs font-medium border border-amber-500/20">
                    Conditional
                  </span>
                )}
                {question.description && (
                  <p className="mt-2 text-sm text-muted-foreground w-full">{question.description}</p>
                )}
              </div>
            </div>

            <Button
              disabled={disabled}
              variant="ghost"
              size="icon"
              className="text-muted-foreground hover:text-destructive shrink-0"
              onClick={(e) => {
                e.stopPropagation()
                onDelete(question.id)
              }}
            >
              <Trash className="h-4 w-4" />
              <span className="sr-only">Delete</span>
            </Button>
          </div>

          <div className="px-2">
            {isOptionsType ? (
              question.type === "dropdown" ? (
                <div className="flex h-10 w-full max-w-sm items-center justify-between rounded-md border border-input bg-muted/50 px-3 py-2 text-sm text-muted-foreground opacity-70">
                  <span>{question.options?.[0] || "Option 1"}</span>
                  <ChevronDown className="h-4 w-4 opacity-50" />
                </div>
              ) : (
                <div className="space-y-2">
                  {question.options?.map((option, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 text-sm text-muted-foreground"
                    >
                      <div
                        className={`h-4 w-4 border border-muted-foreground/30 flex-shrink-0 ${
                          question.type === "checkbox" ? "rounded-sm" : "rounded-full"
                        }`}
                      />
                      <span>{option}</span>
                    </div>
                  ))}
                </div>
              )
            ) : question.type === "file_upload" ? (
              <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-border bg-muted/30 p-6 text-center">
                <Upload className="h-8 w-8 text-muted-foreground mb-2" />
                <p className="text-sm font-medium text-muted-foreground">
                  File upload (
                  {((question.settings?.allowedTypes || ["image/*", "application/pdf", ".doc/.docx"]) as string[])
                    .map((t: string) =>
                      t === "image/*"
                        ? "Image"
                        : t === "application/pdf"
                        ? "PDF"
                        : t === ".doc/.docx"
                        ? "Document"
                        : t
                    )
                    .join(", ")}{" "}
                  · max {question.settings?.maxSizeMB ?? 5}MB)
                </p>
              </div>
            ) : question.type === "signature" ? (
              <div className="h-24 w-full rounded-lg border-2 border-dashed border-border bg-muted/20 flex flex-col items-center justify-center text-muted-foreground text-xs">
                <span>Sign here with pen or finger</span>
                <span className="text-[10px] opacity-60 mt-1">E-signature capture canvas</span>
              </div>
            ) : question.type === "phone" ? (
              <div className="flex items-center gap-2 max-w-sm">
                <span className="px-3 py-2 rounded-md border border-input bg-muted text-xs font-semibold text-muted-foreground">
                  🇮🇳 +91
                </span>
                <Input disabled placeholder="98765 43210" className="bg-muted/50 text-muted-foreground" />
              </div>
            ) : question.type === "slot_booking" ? (
              <div className="p-3 rounded-lg border border-input bg-muted/30 text-xs text-muted-foreground space-y-1">
                <div className="font-semibold text-foreground">Interactive Appointment Slot Booking</div>
                <div className="opacity-75">Date picker with dynamic available 30-min time slots</div>
              </div>
            ) : (
              <Input
                disabled
                className="bg-muted/50 text-muted-foreground"
                placeholder={
                  question.settings?.placeholder ||
                  (question.type === "long_text"
                    ? "Long text response..."
                    : "Short text response...")
                }
              />
            )}

          </div>

          <div
            className="mt-6 flex items-center justify-end gap-2 border-t border-border pt-4 px-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center space-x-2">
              <Checkbox
                disabled={disabled}
                id={`required-${question.id}`}
                checked={question.required}
                onCheckedChange={(checked) =>
                  onUpdate(question.id, { required: !!checked })
                }
              />
              <Label htmlFor={`required-${question.id}`} className={disabled ? "opacity-70" : ""}>Required</Label>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}


