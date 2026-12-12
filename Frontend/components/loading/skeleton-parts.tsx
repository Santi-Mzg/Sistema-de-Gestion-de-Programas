import type { ReactNode } from "react"
import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"

export interface LoadingProps {
  label?: string
  className?: string
}

export function LoadingRegion({ label = "Cargando...", className, children }: LoadingProps & { children: ReactNode }) {
  return (
    <div role="status" aria-live="polite" className={cn("min-w-0", className)} data-slot="loading-skeleton">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  )
}

export function FieldSkeleton({ height = "h-9", feedback = false }: { height?: string; feedback?: boolean }) {
  return (
    <div className="min-w-0 space-y-2" data-slot="field-skeleton">
      <Skeleton className="h-5 w-32 max-w-full" />
      <Skeleton className={cn("w-full", height)} />
      {feedback && <div className="min-h-5" />}
    </div>
  )
}

export function FieldsSkeleton({ count, className = "grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0", feedback = false }: { count: number; className?: string; feedback?: boolean }) {
  return <div className={className}>{Array.from({ length: count }, (_, field) => <FieldSkeleton key={field} feedback={feedback} />)}</div>
}

export function ActionsSkeleton({ count = 2, className = "flex flex-col sm:flex-row gap-3 pt-4 border-t border-border" }: { count?: number; className?: string }) {
  return <div className={className}>{Array.from({ length: count }, (_, action) => <Skeleton key={action} className="h-9 min-w-0 flex-1" />)}</div>
}

export function PaginationSkeleton() {
  return (
    <div className="flex flex-col gap-3 py-4 px-4 sm:flex-row sm:items-center sm:justify-between" data-slot="pagination-skeleton">
      <Skeleton className="h-5 w-52 max-w-full" />
      <div className="flex flex-wrap justify-center gap-1">
        <Skeleton className="h-5 w-full sm:hidden" />
        {[0, 1, 2, 3].map(page => <Skeleton key={page} className="size-11 sm:size-8" />)}
      </div>
    </div>
  )
}

export function SortSkeleton() {
  return <div className="flex min-w-0 items-end gap-2" data-slot="sort-skeleton"><div className="min-w-0 flex-1 space-y-2"><Skeleton className="h-5 w-24" /><Skeleton className="h-11 w-full" /></div><Skeleton className="size-11 shrink-0" /></div>
}
