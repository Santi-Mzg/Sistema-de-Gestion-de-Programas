
"use client"

import { cn } from "@/lib/utils"
import LoadingSpinner from "@/components/ui/loading-spinner"

interface LoadingOverlayProps {
  isLoading: boolean
  message?: string
  className?: string
  size?: "sm" | "md" | "lg"
  variant?: "overlay" | "inline" | "fullscreen"
}

export default function LoadingOverlay({
  isLoading,
  message = "Cargando...",
  className,
  size = "md",
  variant = "overlay",
}: LoadingOverlayProps) {
  if (!isLoading) return null

  const variantClasses = {
    overlay: "fixed inset-0 z-50 bg-background/50 backdrop-blur-sm",
    inline: "absolute inset-0 z-50 bg-background/50 backdrop-blur-sm",
    fullscreen: "fixed inset-0 z-50 bg-background",
  }

  return (
    <div className={cn(variantClasses[variant], "flex items-center justify-center", className)}>
      <LoadingSpinner size={size} text={message} className="flex-col gap-3" />
    </div>
  )
}
