import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import LoadingSpinner from "@/components/ui/loading-spinner"
import { cn } from "@/lib/utils"
import { MissingProgramsSkeleton, ProgramListSkeleton } from "./list-skeletons"
import { OptionsSkeleton } from "./options-skeletons"
import { LoadingRegion, type LoadingProps } from "./skeleton-parts"

function SummaryHeading({ compact = false }: { compact?: boolean }) {
  return <CardHeader className={compact ? "pb-1" : "pb-2"}><div className="flex items-center gap-2"><Skeleton className="size-8 shrink-0" /><Skeleton className="h-6 w-3/4" /></div><Skeleton className="h-5 w-full" /></CardHeader>
}

function StatBoxes({ count = 2 }: { count?: number }) {
  return <>{Array.from({ length: count }, (_, box) => <div key={box} className="rounded-lg border px-3 py-2 space-y-1"><Skeleton className="h-5 w-4/5" /><Skeleton className="h-7 w-10" /></div>)}</>
}

function LegendSkeleton({ vertical = false }: { vertical?: boolean }) {
  return <div className={vertical ? "flex min-w-0 flex-1 flex-col gap-2" : "grid min-w-0 flex-1 grid-cols-2 gap-2 gap-x-4"}>{Array.from({ length: 6 }, (_, stage) => <div key={stage} className="flex min-w-0 items-center justify-between gap-2"><div className="flex min-w-0 flex-1 items-center gap-2"><Skeleton className="size-2 shrink-0 rounded-full" /><Skeleton className="h-4 w-full" /></div><Skeleton className="h-4 w-4 shrink-0" /></div>)}</div>
}

export function DashboardSkeleton({ role, label = "Cargando panel...", className }: LoadingProps & { role?: string | null }) {
  if (!role) return <LoadingSpinner text={label} className={cn("p-8", className)} />

  const direction = role === "SYSTEM_ADMIN" || role === "DIRECCION_ADMINISTRATIVA";
  const teacher = role === "DOCENTE";
  const coordination = role === "COORDINADOR_AREA" || role === "COORDINACION_COMISION_CURRICULAR";
  const secretary = role === "SECRETARIA";
  const administration = role === "ADMINISTRACION";
  return (
    <LoadingRegion label={label} className={className}>
      <div className="p-8 max-w-7xl mx-auto" data-layout={`panel-${role}`}>
        <div className={direction ? "grid grid-cols-1 items-stretch gap-4 lg:grid-cols-2" : "grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3"} data-slot="dashboard-summary-skeleton">
          <Card className="h-full shadow-sm">
            <SummaryHeading compact={!teacher && !coordination} />
            <CardContent className={teacher || coordination ? "pt-2" : "pt-1"}>
              {coordination ? <OptionsSkeleton kind="carreras" /> : <>
                <div className={teacher ? "mb-4" : "mb-2 flex items-baseline gap-2"}><Skeleton className="h-9 w-14" />{!teacher && <Skeleton className="h-5 w-28" />}</div>
                {teacher ? <div className="grid grid-cols-2 gap-2 border-t pt-3"><StatBoxes /></div>
                  : <div className="grid grid-cols-3 gap-2 border-t pt-4 mt-4">{[0, 1, 2, 3, 4, 5].map(stat => <div key={stat} className="rounded-md bg-muted/30 px-2 py-1.5 space-y-1"><Skeleton className="h-5 w-8" /><Skeleton className="h-3 w-full" /></div>)}</div>}
                {direction && <div className="mt-4 border-t pt-4"><StatBoxes count={1} /></div>}
              </>}
            </CardContent>
          </Card>
          <Card className="h-full shadow-sm">
            <SummaryHeading compact={!teacher} />
            <CardContent className={teacher ? "pt-2" : "pt-0"}>
              {teacher ? <><Skeleton className="mb-4 h-3 w-full rounded-full" /><LegendSkeleton /><div className="mt-4 border-t pt-2"><Skeleton className="h-5 w-full" /></div></>
                : <><div className={coordination ? "flex items-center gap-3" : "flex flex-col items-center gap-3"}><div className="relative h-[150px] w-[150px] shrink-0"><Skeleton className="size-[150px] rounded-full" /><div className="absolute inset-7 rounded-full bg-card" /></div><LegendSkeleton vertical={coordination} /></div>{coordination && <div className="mt-2 border-t pt-2"><Skeleton className="h-4 w-full" /></div>}</>}
            </CardContent>
          </Card>
          {!direction && <Card className="h-full flex flex-col shadow-sm"><SummaryHeading /><CardContent className="flex flex-1 flex-col pt-2"><Skeleton className="mb-4 h-9 w-24" />{!coordination && <div className={teacher ? "mt-auto grid grid-cols-2 gap-2 border-t pt-3" : "mt-auto grid grid-cols-1 gap-2 border-t pt-2"}>{secretary ? <><div className="grid grid-cols-2 gap-2 pt-2"><StatBoxes /></div><StatBoxes count={1} /></> : <StatBoxes count={2} />}</div>}</CardContent></Card>}
        </div>
        {administration && <div className="mb-6 mt-6"><Skeleton className="h-10 w-44" /></div>}
        {!direction && <Card className="mb-6 mt-6"><CardHeader><Skeleton className="h-4 w-44" /></CardHeader><CardContent><ProgramListSkeleton kind={role === "COORDINACION_COMISION_CURRICULAR" ? "pendientes-coordinacion" : "pendientes"} role={role} rows={2} /></CardContent></Card>}
        {(direction || secretary || administration) && <Card className="mb-6 mt-6 min-w-0"><CardHeader className="min-w-0 px-3 md:px-6"><Skeleton className="h-4 w-80 max-w-full" /></CardHeader><CardContent className="min-w-0 px-3 md:px-6"><Skeleton className="mb-4 h-9 w-full" /><MissingProgramsSkeleton role={role} /></CardContent></Card>}
      </div>
    </LoadingRegion>
  )
}
