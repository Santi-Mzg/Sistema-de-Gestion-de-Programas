import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"
import { ActionsSkeleton, FieldSkeleton, FieldsSkeleton, LoadingRegion, type LoadingProps } from "./skeleton-parts"

export type ProgramFormKind = "creacion" | "administracion" | "secretaria-inicial" | "docente" | "revision" | "comision" | "consulta"
const sectionStyles = "border-l-4 border-primary px-3 py-4 sm:px-6 bg-primary/5 rounded-r-lg space-y-6"

function CareerBlockSkeleton() {
  return (
    <div className="relative border-2 border-primary/20 rounded-lg p-3 sm:p-6 bg-background space-y-6" data-slot="career-block-skeleton">
      <Skeleton className="h-7 w-3/4" />
      <FieldsSkeleton count={3} className="grid grid-cols-1 md:grid-cols-3 gap-6 [&>*]:min-w-0" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 [&>*]:min-w-0">
        {[0, 1].map(group => <div key={group} className="space-y-3 border border-primary/20 rounded-lg p-4 bg-primary/5"><Skeleton className="h-5 w-36 max-w-full" /><div className="space-y-2">{[0, 1].map(row => <div key={row} className="flex items-center gap-2 p-2"><Skeleton className="size-4 shrink-0" /><Skeleton className="h-5 w-3/4" /></div>)}</div></div>)}
      </div>
      <FieldSkeleton height="h-16" />
    </div>
  )
}

/** Los bloques siguen el orden, las grillas y las alturas mínimas de los formularios de cada actor. */
export function ProgramFormSkeleton({ kind, careerBlocks, label = "Cargando programa...", className }: LoadingProps & { kind: ProgramFormKind; careerBlocks?: number }) {
  const creation = kind === "creacion";
  const administrative = creation || kind === "administracion" || kind === "secretaria-inicial";
  const consultation = kind === "consulta";
  const review = kind === "revision" || kind === "comision";
  const blocks = careerBlocks ?? (creation ? 0 : 1);
  const textHeights = administrative ? ["h-20", "h-20", kind === "secretaria-inicial" ? "h-24" : "h-20", "h-20", "h-20", "h-20", "h-20"]
    : kind === "docente" ? ["h-24", "h-24", "h-20", "h-24", "h-24", "h-24", "h-24"] : ["h-24", "h-24", "h-32", "h-32", "h-24", "h-24", "h-32"];
  return (
    <LoadingRegion label={label} className={className}>
      <div className={cn(!consultation && "space-y-8", kind === "revision" && "pb-8")} data-layout={`programa-${kind}`}>
        <div className={cn(sectionStyles, consultation && "space-y-0 px-6")} data-slot="program-basic-skeleton">
          <Skeleton className={cn("h-7 w-44 max-w-full", consultation && "mb-6")} />
          <FieldsSkeleton count={2} className={consultation ? "space-y-6 grid grid-cols-1 md:grid-cols-2 gap-6" : undefined} />
          <div className={consultation ? "space-y-6 grid grid-cols-2 md:grid-cols-3 gap-6" : "grid grid-cols-1 md:grid-cols-3 gap-6 [&>*]:min-w-0"}>
            <FieldSkeleton feedback={creation} /><FieldSkeleton /><FieldSkeleton />
          </div>
          <FieldSkeleton feedback={administrative} />
        </div>
        <div className={cn("border-l-4 border-accent px-3 py-4 sm:px-6 bg-accent/5 rounded-r-lg", consultation && "px-6")} data-slot="program-careers-skeleton">
          <div className="mb-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center"><Skeleton className="h-7 w-52 max-w-full" />{kind === "secretaria-inicial" && <Skeleton className="h-8 w-36" />}</div>
          <div className="space-y-6">{Array.from({ length: blocks }, (_, block) => <CareerBlockSkeleton key={block} />)}</div>
        </div>
        <div className={cn(sectionStyles, consultation && "px-6")} data-slot="program-hours-skeleton">
          <Skeleton className="h-7 w-60 max-w-full" />
          {consultation ? <><FieldsSkeleton count={4} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4" /><FieldSkeleton /></>
            : <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 [&>*]:min-w-0">{Array.from({ length: 5 }, (_, field) => <FieldSkeleton key={field} feedback={administrative ? field < 4 : kind === "docente" && field === 4} />)}</div>}
        </div>
        <div className={cn(sectionStyles, consultation && "px-6")} data-slot="program-content-skeleton">
          {!administrative && <Skeleton className="h-7 w-44 max-w-full" />}
          {textHeights.map((height, field) => <div key={field} className="relative">{kind === "docente" && field === 6 && <Skeleton className="absolute right-0 top-0 h-9 w-28" />}<FieldSkeleton height={height} feedback={kind === "docente" ? field !== 2 : kind === "secretaria-inicial" && field === 2} /></div>)}
        </div>
        <ActionsSkeleton count={consultation ? 1 : creation || kind === "administracion" ? 2 : 3} className={review || consultation ? "flex flex-col gap-3 pt-6 border-t border-border bg-background z-10 p-4 rounded-t-lg sm:flex-row" : undefined} />
      </div>
    </LoadingRegion>
  )
}

export function TimelineSkeleton({ label = "Cargando historial de estados...", className }: LoadingProps) {
  return (
    <LoadingRegion label={label} className={className}>
      <div className="mx-auto w-full max-w-5xl pb-6" data-layout="historial-estados"><div className="w-full space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"><Skeleton className="h-4 w-64 max-w-full" /><Skeleton className="h-4 w-24" /></div>
        <div className="space-y-2.5">{[0, 1, 2, 3].map(step => <div key={step} className="relative min-w-0 pl-8">
          <Skeleton className="absolute left-1 top-3 size-4 rounded-full" />{step !== 3 && <div className="absolute left-3 top-9 -bottom-2.5 w-px bg-border" />}
          <div className="min-w-0 overflow-hidden rounded-lg border border-l-4 shadow-xs">
            <div className="flex flex-col gap-1.5 px-3 py-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4"><Skeleton className="h-5 w-52 max-w-full" /><Skeleton className="h-5 w-32 max-w-full" /></div>
            <div className="grid min-w-0 grid-cols-1 gap-x-4 gap-y-2 border-t border-border/60 px-3 py-2 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map(field => <div key={field} className="min-w-0 space-y-1"><Skeleton className="h-4 w-24" /><Skeleton className="h-5 w-3/4" /></div>)}</div>
          </div>
        </div>)}</div>
      </div></div>
    </LoadingRegion>
  )
}
