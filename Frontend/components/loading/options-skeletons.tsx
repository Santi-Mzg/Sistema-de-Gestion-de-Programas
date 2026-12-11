import { Skeleton } from "@/components/ui/skeleton"
import { LoadingRegion, type LoadingProps } from "./skeleton-parts"

export function OptionsSkeleton({ kind, label = "Cargando opciones...", rows = 3 }: LoadingProps & { kind: "usuarios" | "planes" | "carreras" | "correlativas"; rows?: number }) {
  return (
    <LoadingRegion label={label}>
      {kind === "correlativas" ? <div className="pt-6 grid grid-cols-1 md:grid-cols-2 gap-4 [&>*]:min-w-0">{[0, 1].map(group => <div key={group} className="space-y-3 border border-primary/20 rounded-lg p-4 bg-primary/5"><Skeleton className="h-5 w-36 max-w-full" /><div className="space-y-2">{Array.from({ length: rows }, (_, row) => <div key={row} className="flex items-center gap-2 p-2"><Skeleton className="size-4 shrink-0" /><Skeleton className="h-5 w-3/4" /></div>)}</div></div>)}</div>
        : <div className={kind === "carreras" ? "space-y-2 border-t pt-3" : "space-y-2"}>
          {kind === "planes" && <Skeleton className="mb-2 h-5 w-44 max-w-full" />}
          {Array.from({ length: rows }, (_, row) => kind === "usuarios" ? <div key={row} className="w-full p-4 rounded-xl border-2 space-y-1"><Skeleton className="h-6 w-3/5" /><Skeleton className="h-5 w-1/3" /></div>
            : <div key={row} className={kind === "planes" ? "flex items-center gap-3 rounded-lg border-2 px-4 py-3" : "flex min-w-0 items-center gap-2 rounded-lg border px-3 py-2"}><Skeleton className={kind === "planes" ? "size-4 shrink-0 rounded-full" : "size-7 shrink-0"} /><Skeleton className="h-5 w-3/4" /></div>)}
        </div>}
    </LoadingRegion>
  )
}
