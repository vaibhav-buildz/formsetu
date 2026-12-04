"use client"

import * as React from "react"
import { Button } from "@/components/ui/button"
import { Mic, MicOff } from "lucide-react"

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void
  disabled?: boolean
  currentValue?: string
}

interface SpeechRecognitionInstance {
  continuous: boolean
  interimResults: boolean
  lang: string
  onstart: (() => void) | null
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}
type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionInstance
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance
}
const subscribeSupport = () => () => {}
const getSupport = () => Boolean((window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition)
const getServerSupport = () => false

export function VoiceInputButton({ onTranscript, disabled, currentValue = "" }: VoiceInputButtonProps) {
  const [isListening, setIsListening] = React.useState(false)
  const isSupported = React.useSyncExternalStore(subscribeSupport, getSupport, getServerSupport)
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null)

  React.useEffect(() => {
    return () => recognitionRef.current?.stop()
  }, [])

  const startListening = () => {
    if (disabled || !isSupported) return
    const SpeechRecognition =
      (window as SpeechWindow).SpeechRecognition || (window as SpeechWindow).webkitSpeechRecognition
    if (!SpeechRecognition) return

    try {
      const recognition = new SpeechRecognition()
      recognition.continuous = false
      recognition.interimResults = false
      recognition.lang = "en-IN" // Standard Indian English, falls back gracefully

      recognition.onstart = () => {
        setIsListening(true)
      }

      recognition.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript
        if (transcript) {
          const updated = currentValue ? `${currentValue.trim()} ${transcript}` : transcript
          onTranscript(updated)
        }
      }

      recognition.onerror = () => {
        console.warn("Speech recognition failed")
        setIsListening(false)
      }

      recognition.onend = () => {
        setIsListening(false)
      }

      recognitionRef.current = recognition
      recognition.start()
    } catch (err) {
      console.error("Speech recognition startup error:", err)
      setIsListening(false)
    }
  }

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
      setIsListening(false)
    }
  }

  if (!isSupported) {
    return null
  }

  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      disabled={disabled}
      onClick={isListening ? stopListening : startListening}
      title={isListening ? "Listening... click to stop" : "Speak to answer (Voice dictation)"}
      className={`h-8 w-8 rounded-full shrink-0 transition-all ${
        isListening
          ? "bg-red-500/10 text-red-600 dark:text-red-400 animate-pulse border border-red-500/40"
          : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {isListening ? (
        <MicOff className="h-4 w-4" />
      ) : (
        <Mic className="h-4 w-4" />
      )}
    </Button>
  )
}
