"use client"

import type { ComponentProps } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"

type LoadingButtonProps = Omit<ComponentProps<typeof Button>, "asChild"> & {
  loading?: boolean
  loadingText?: string
}

export function LoadingButton({ children, loading = false, loadingText, disabled, ...props }: LoadingButtonProps) {
  return <Button {...props} disabled={disabled || loading} aria-busy={loading || undefined}>
    {loading && <Loader2 aria-hidden="true" className="size-4 shrink-0 motion-safe:animate-spin" />}
    {loading ? loadingText ?? children : children}
  </Button>
}
