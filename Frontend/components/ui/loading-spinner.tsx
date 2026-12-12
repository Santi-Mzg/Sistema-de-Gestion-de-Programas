
"use client"

import { cn } from "@/lib/utils"
import { Loader2 } from "lucide-react"

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg" | "xl"
  className?: string
  text?: string
}

export default function LoadingSpinner({ size = "md", className, text }: LoadingSpinnerProps) {
  const sizeClasses = {
    sm: "h-4 w-4",
    md: "h-6 w-6",
    lg: "h-8 w-8",
    xl: "h-12 w-12",
  }

  const textSizeClasses = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-lg",
    xl: "text-xl",
  }

  return (
    <div role="status" aria-live="polite" className={cn("flex items-center justify-center gap-2", className)}>
      <Loader2 aria-hidden="true" className={cn("shrink-0 text-primary motion-safe:animate-spin", sizeClasses[size])} />
      <span className={text ? cn("text-muted-foreground", textSizeClasses[size]) : "sr-only"}>{text ?? "Cargando..."}</span>
    </div>
  )
}

export function RefreshIndicator({ active, text = "Actualizando..." }: { active?: boolean; text?: string }) {
  if (!active) return null
  return <LoadingSpinner size="sm" text={text} className="mb-3 justify-start [&>span]:text-xs" />
}
