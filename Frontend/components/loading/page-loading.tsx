"use client"

import { useRole } from "@/context/role-context"
import { Skeleton } from "@/components/ui/skeleton"
import { FieldSkeleton } from "./skeleton-parts"
import { EntityCreateSkeleton, EntityDetailSkeleton } from "./entity-skeletons"
import { EntityListSkeleton, ProgramListSkeleton, type EntityKind } from "./list-skeletons"
import { ProgramFormSkeleton, type ProgramFormKind } from "./program-skeletons"

/** El fallback de ruta incluye los filtros; el de la consulta conserva los filtros ya montados. */
export function EntityListLoading({ entity }: { entity: EntityKind }) {
  const { activeRole } = useRole()
  const canCreate = entity === "areas" ? ["SYSTEM_ADMIN", "DIRECCION_ADMINISTRATIVA", "SECRETARIA"].includes(activeRole ?? "")
    : ["SYSTEM_ADMIN", "DIRECCION_ADMINISTRATIVA", "SECRETARIA", "ADMINISTRACION"].includes(activeRole ?? "")
  return <>
    {entity !== "departamentos" && <div aria-hidden="true" className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4"><Skeleton className="h-9 w-full" />{canCreate && <Skeleton className="h-10 w-44 shrink-0" />}</div>}
    <EntityListSkeleton entity={entity} role={activeRole} />
  </>
}

export function EntityCreateLoading({ entity }: { entity: EntityKind }) {
  return <EntityCreateSkeleton entity={entity} />
}

export function EntityDetailLoading({ entity }: { entity: EntityKind | "perfil" }) {
  const { activeRole } = useRole()
  return <EntityDetailSkeleton entity={entity} role={activeRole} />
}

export function ProgramListLoading({ versions = false }: { versions?: boolean }) {
  const { activeRole } = useRole()
  const coordination = activeRole === "COORDINACION_COMISION_CURRICULAR"
  return <>
    {!versions && <div aria-hidden="true" className="mb-4 rounded-lg border bg-muted/30 p-3"><div className={coordination ? "grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1.25fr)_minmax(0,1.25fr)_5.5rem]" : "grid grid-cols-[minmax(0,1fr)_5.5rem] gap-3 xl:grid-cols-[minmax(0,2fr)_minmax(0,1.25fr)_5.5rem]"}>
      <div className="col-span-2 xl:col-span-1"><FieldSkeleton /></div>{coordination && <div className="col-span-2 xl:col-span-1"><FieldSkeleton /></div>}<FieldSkeleton /><FieldSkeleton />
    </div></div>}
    <ProgramListSkeleton kind={versions ? "versiones" : coordination ? "coordinacion" : "listado"} role={activeRole} />
  </>
}

export function ProgramFormLoading({ kind }: { kind: ProgramFormKind }) {
  return <ProgramFormSkeleton kind={kind} />
}

