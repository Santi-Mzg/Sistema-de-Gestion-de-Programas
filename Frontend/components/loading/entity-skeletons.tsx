import type { ReactNode } from "react"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { ActionsSkeleton, FieldSkeleton, FieldsSkeleton, LoadingRegion, type LoadingProps } from "./skeleton-parts"
import type { EntityKind } from "./list-skeletons"

export function EntityCreateSkeleton({ entity, label = "Cargando formulario...", className }: LoadingProps & { entity: EntityKind }) {
  return (
    <LoadingRegion label={label} className={className}>
      <div className="space-y-6" data-layout={`crear-${entity}`}>
        <div className={entity === "areas" ? "border-l-4 border-primary px-6 py-4 bg-primary/5 rounded-r-lg" : "border-l-4 border-primary px-6 py-4 bg-primary/5 rounded-r-lg space-y-6"}>
          <FieldsSkeleton count={2} />
          {entity === "carreras" && <FieldsSkeleton count={3} className="grid grid-cols-1 md:grid-cols-3 gap-6 [&>*]:min-w-0" />}
          {entity === "departamentos" && <><FieldSkeleton /><FieldSkeleton /><FieldSkeleton /></>}
          {(entity === "materias" || entity === "usuarios") && <FieldsSkeleton count={2} />}
          {entity === "usuarios" && <div className="space-y-3"><Skeleton className="h-5 w-16" /><div className="space-y-3">{[0, 1].map(role => <div key={role} className="flex items-center gap-2"><Skeleton className="size-4" /><Skeleton className="h-5 w-32" /></div>)}</div></div>}
          <ActionsSkeleton count={1} className="flex flex-col sm:flex-row gap-3 pt-4" />
        </div>
      </div>
    </LoadingRegion>
  )
}

function GeneralCard({ children, margin = false }: { children: ReactNode; margin?: boolean }) {
  return (
    <Card className={margin ? "mb-6 border-2 border-border shadow-xl" : "border-2 border-border shadow-xl"}>
      <CardHeader className="bg-linear-to-r from-primary/5 to-accent/5 border-b-2 border-border">
        <Skeleton className="h-8 w-60 max-w-full" /><Skeleton className="h-6 w-48 max-w-full" />
      </CardHeader>
      <CardContent className="p-6"><div className="space-y-6">{children}</div></CardContent>
    </Card>
  )
}

function AssignmentCard({ editable }: { editable: boolean }) {
  return (
    <Card className="border-2 border-primary/30 shadow-xl top-8">
      <CardHeader className="bg-linear-to-br from-primary/10 to-accent/10 border-b-2 border-primary/20"><Skeleton className="h-7 w-full" /></CardHeader>
      <CardContent className="p-6 space-y-6">
        <div className="rounded-xl p-5 border-2 border-border bg-muted/30 space-y-3"><Skeleton className="h-4 w-32 max-w-full" /><Skeleton className="mx-auto h-6 w-3/4" /><Skeleton className="mx-auto h-5 w-1/2" /></div>
        {editable && <Skeleton className="h-12 w-full" />}
      </CardContent>
    </Card>
  )
}

export function EntityDetailSkeleton({ entity, role, label = "Cargando datos...", className }: LoadingProps & { entity: EntityKind | "perfil"; role?: string | null }) {
  const user = entity === "usuarios" || entity === "perfil";
  const sidebar = entity === "areas" || entity === "carreras" || entity === "departamentos";
  const manager = ["SYSTEM_ADMIN", "DIRECCION_ADMINISTRATIVA", "SECRETARIA", "ADMINISTRACION"].includes(role ?? "");
  const editable = entity === "departamentos" ? role === "SYSTEM_ADMIN" : entity === "areas" ? ["SYSTEM_ADMIN", "DIRECCION_ADMINISTRATIVA", "SECRETARIA"].includes(role ?? "") : manager || user;
  return (
    <LoadingRegion label={label} className={className}>
      <div className={entity === "departamentos" ? undefined : "min-h-screen bg-background"} data-layout={`detalle-${entity}`}>
        <div className="max-w-6xl mx-auto p-8">
          <div className={entity === "materias" ? "grid grid-cols-1 gap-8" : "grid grid-cols-1 lg:grid-cols-3 gap-8"}>
            <div className={entity === "materias" ? undefined : "lg:col-span-2"}>
              <GeneralCard margin={entity === "carreras"}>
                <FieldSkeleton />
                {entity === "carreras" && <FieldSkeleton />}
                {entity === "departamentos" && <><FieldsSkeleton count={2} className="grid grid-cols-1 md:grid-cols-2 gap-6" /><FieldSkeleton /><FieldSkeleton /></>}
                {entity === "materias" && <FieldsSkeleton count={2} className="grid grid-cols-1 md:grid-cols-2 gap-6" />}
                {user && Array.from({ length: entity === "perfil" ? 5 : 3 }, (_, field) => <FieldsSkeleton key={field} count={1} className="grid grid-cols-1 md:grid-cols-2 gap-6" />)}
                {editable && <ActionsSkeleton count={user || entity === "materias" ? 2 : 1} className="flex gap-3 pt-4 border-t-2 border-border" />}
              </GeneralCard>
              {entity === "carreras" && <Card className="mb-6 border-2 border-border shadow-xl">
                <CardHeader className="bg-linear-to-r from-primary/5 to-accent/5 border-b-2 border-border"><div className="flex items-center justify-between gap-3"><Skeleton className="h-7 w-48 max-w-full" />{manager && <Skeleton className="h-8 w-24" />}</div></CardHeader>
                <CardContent className="p-6 space-y-3">{[0, 1].map(plan => <div key={plan} className="flex items-center justify-between gap-3 p-4 border-2 border-border rounded-lg"><div className="flex min-w-0 flex-1 items-center gap-3"><Skeleton className="size-9 shrink-0" /><div className="min-w-0 flex-1 space-y-1"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-4 w-1/3" /></div></div>{manager && <Skeleton className="h-8 w-20" />}</div>)}</CardContent>
              </Card>}
            </div>
            {sidebar && <div className="lg:col-span-1 space-y-4" data-slot="assignment-column-skeleton"><AssignmentCard editable={editable} />{entity === "departamentos" && <AssignmentCard editable={role === "SYSTEM_ADMIN" || role === "DIRECCION_ADMINISTRATIVA"} />}</div>}
          </div>
        </div>
      </div>
    </LoadingRegion>
  )
}
