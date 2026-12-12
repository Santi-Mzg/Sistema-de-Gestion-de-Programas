import { cn } from "@/lib/utils"
import { Skeleton } from "@/components/ui/skeleton"
import { LoadingRegion, PaginationSkeleton, SortSkeleton, type LoadingProps } from "./skeleton-parts"

export type EntityKind = "areas" | "carreras" | "departamentos" | "materias" | "usuarios"
export type ProgramListKind = "listado" | "coordinacion" | "pendientes" | "pendientes-coordinacion" | "versiones"
type Column = "text" | "materia" | "badge" | "acciones" | "ver" | "acciones-programa" | "continuar" | "plan" | "anio"

const administrativeRoles = ["SYSTEM_ADMIN", "DIRECCION_ADMINISTRATIVA", "SECRETARIA", "ADMINISTRACION"]

export function CellSkeleton({ kind }: { kind: Column }) {
  if (kind === "acciones") return <div className="flex flex-wrap justify-center gap-2"><Skeleton className="h-8 w-20" /><Skeleton className="h-8 w-20" /></div>
  if (kind === "ver") return <div className="flex justify-center"><Skeleton className="h-8 w-20" /></div>
  if (kind === "continuar") return <div className="flex justify-end"><Skeleton className="h-8 w-28" /></div>
  if (kind === "acciones-programa") return <div className="flex justify-end gap-1"><Skeleton className="size-8" /><Skeleton className="size-8" /></div>
  if (kind === "badge") return <Skeleton className="h-6 w-32 max-w-full rounded-full" />
  if (kind === "anio") return <Skeleton className="h-4 w-10" />
  return <div className="space-y-1"><Skeleton className="h-4 w-4/5" />{(kind === "materia" || kind === "plan") && <Skeleton className="h-3 w-2/5" />}</div>
}

function DesktopTable({ columns, rows, className, coordination = false, pagination = true }: { columns: Column[]; rows: number; className?: string; coordination?: boolean; pagination?: boolean }) {
  return (
    <div className="hidden min-w-0 overflow-hidden border rounded-xl shadow-sm md:block">
      <div className="overflow-x-auto">
        <table className={cn("w-full text-sm border-collapse", className)}>
          <thead className="bg-primary text-primary-foreground"><tr>
            {columns.map((column, index) => <th key={index} className={cn("px-3 text-left", coordination ? "py-3" : "py-2", ["acciones", "ver", "acciones-programa", "continuar"].includes(column) && "w-40", column === "anio" && "w-16")}>
              <Skeleton className="h-5 w-20 max-w-full bg-primary-foreground/25" />
            </th>)}
          </tr></thead>
          <tbody className="divide-y">
            {Array.from({ length: rows }, (_, row) => <tr key={row}>
              {columns.map((column, index) => <td key={index} className={cn("px-3", coordination ? "py-2" : "py-1.5")}><CellSkeleton kind={column} /></td>)}
            </tr>)}
          </tbody>
        </table>
      </div>
      {pagination && <PaginationSkeleton />}
    </div>
  )
}

function MobileCards({ rows, details, subtitle = false, badge = false, year = false, actions = 2, sortable = false }: { rows: number; details: number; subtitle?: boolean; badge?: boolean; year?: boolean; actions?: number; sortable?: boolean }) {
  return (
    <div className="min-w-0 space-y-3 md:hidden">
      {sortable && <SortSkeleton />}
      <div className="grid min-w-0 gap-3">
        {Array.from({ length: rows }, (_, row) => <article key={row} className="min-w-0 space-y-3 rounded-xl border border-border bg-background p-3 shadow-sm" data-slot="mobile-card-skeleton">
          <header className="flex items-start justify-between gap-3"><div className="min-w-0 flex-1 space-y-1"><Skeleton className="h-5 w-3/4" />{subtitle && <Skeleton className="h-4 w-1/3" />}</div>{year && <Skeleton className="h-6 w-12" />}</header>
          {badge && <Skeleton className="h-6 w-40 max-w-full rounded-full" />}
          {details > 0 && <dl className="space-y-2">{Array.from({ length: details }, (_, detail) => <div key={detail} className="space-y-1"><dt><Skeleton className="h-4 w-24" /></dt><dd><Skeleton className="h-5 w-3/4" /></dd></div>)}</dl>}
          {actions > 0 && <footer className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">{Array.from({ length: actions }, (_, action) => <Skeleton key={action} className="h-11 w-24" />)}</footer>}
        </article>)}
      </div>
    </div>
  )
}

export function EntityListSkeleton({ entity, role, rows = 5, label = "Cargando listado...", className }: LoadingProps & { entity: EntityKind; role?: string | null; rows?: number }) {
  const manages = administrativeRoles.includes(role ?? "");
  const areaActions = ["SYSTEM_ADMIN", "DIRECCION_ADMINISTRATIVA", "SECRETARIA"].includes(role ?? "");
  const columns: Record<EntityKind, Column[]> = {
    areas: areaActions ? ["text", "acciones"] : ["text"],
    carreras: ["text", "text", manages ? "acciones" : "ver"],
    departamentos: ["text", "text", "text", "text", "text", role === "SYSTEM_ADMIN" ? "acciones" : "ver"],
    materias: ["text", "text", "text", manages ? "acciones" : "ver"],
    usuarios: ["text", "text", "text", "text", "badge", ...(manages ? ["acciones" as const] : [])],
  };
  const details = { areas: 0, carreras: 1, departamentos: 4, materias: 1, usuarios: 3 }[entity];
  return (
    <LoadingRegion label={label} className={className}>
      <div className="w-full bg-background" data-layout={`listado-${entity}`}>
        <div className="min-w-0 p-0 md:p-8 max-w-7xl mx-auto">
          {entity === "departamentos" && <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4"><Skeleton className="h-9 w-full" />{role === "SYSTEM_ADMIN" && <Skeleton className="h-10 w-44 shrink-0" />}</div>}
          <div className="mb-4"><Skeleton className="h-5 w-52 max-w-full" /></div>
          <MobileCards rows={rows} details={details} subtitle={entity === "materias"} actions={entity === "areas" ? areaActions ? 2 : 0 : entity === "usuarios" ? manages ? 2 : 0 : entity === "departamentos" ? role === "SYSTEM_ADMIN" ? 2 : 1 : manages ? 2 : 1} sortable={entity === "usuarios" || entity === "materias"} />
          <DesktopTable columns={columns[entity]} rows={rows} pagination={entity !== "departamentos"} />
          {entity !== "departamentos" && <div className="md:hidden"><PaginationSkeleton /></div>}
        </div>
      </div>
    </LoadingRegion>
  )
}

export function ProgramListSkeleton({ kind = "listado", role, rows = 5, label = "Cargando programas...", className }: LoadingProps & { kind?: ProgramListKind; role?: string | null; rows?: number }) {
  const coordination = kind === "coordinacion";
  const reducedCoordination = kind === "pendientes-coordinacion";
  const reduced = kind === "pendientes" || reducedCoordination;
  const teacher = role === "DOCENTE";
  const columns: Column[] = reducedCoordination ? ["materia", "text", "plan", "text", "continuar"]
    : [...(!reduced ? ["anio" as const] : []), "materia", ...(!teacher ? ["text" as const] : []), ...(coordination ? ["plan" as const] : []), "text", "badge", reduced ? "continuar" : "acciones-programa"];
  return (
    <LoadingRegion label={label} className={className}>
      <div className="w-full bg-background" data-layout={`programas-${kind}`}>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2"><Skeleton className="h-5 w-52 max-w-full" />{kind === "listado" && role === "ADMINISTRACION" && <Skeleton className="h-8 w-36" />}</div>
        <MobileCards rows={rows} subtitle badge year actions={reduced ? 1 : 2} details={(teacher ? 1 : 2) + (coordination || reducedCoordination ? 1 : 0)} sortable />
        <DesktopTable columns={columns} rows={rows} className={coordination ? "min-w-[56rem]" : reduced ? undefined : "min-w-[48rem]"} coordination={coordination} pagination={kind !== "versiones"} />
        {kind !== "versiones" && <div className="md:hidden"><PaginationSkeleton /></div>}
      </div>
    </LoadingRegion>
  )
}

export function MissingProgramsSkeleton({ label = "Cargando materias...", rows = 3, role }: LoadingProps & { rows?: number; role?: string | null }) {
  return <LoadingRegion label={label}><div data-layout="materias-sin-programa"><MobileCards rows={rows} subtitle details={1} actions={role === "ADMINISTRACION" ? 2 : 1} /><DesktopTable columns={["text", "text", "text", role === "ADMINISTRACION" ? "acciones" : "ver"]} rows={rows} pagination={false} /><PaginationSkeleton /></div></LoadingRegion>
}
