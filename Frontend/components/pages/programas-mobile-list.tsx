"use client"

import { Children, type ReactNode } from 'react'
import type { ProgramaCarreraResponseDTO, ProgramaResponseReducedDTO } from '@/app/api/generated/model'
import { getProgramStateLabel, getProgramStateStyles } from '@/lib/utils'
import { MobileListSort } from './entity-mobile-card'

export function ProgramasMobileList<T extends string>({ children, vacio, opciones, sortField, sortOrder, onSort }: {
  children: ReactNode
  vacio: ReactNode
  opciones: { value: T; label: string }[]
  sortField: T
  sortOrder: 'asc' | 'desc'
  onSort: (field: T) => void
}) {
  if (!Children.count(children)) return <div className="rounded-xl border p-6 text-center text-sm text-muted-foreground">{vacio}</div>
  return <section aria-label="Programas" className="min-w-0 space-y-3">
    <MobileListSort opciones={opciones} sortField={sortField} sortOrder={sortOrder} onSort={onSort} />
    <div className="grid min-w-0 gap-3">{children}</div>
  </section>
}

/** Solo presenta información: cada lista conserva sus permisos y callbacks. */
export function ProgramaCard({ programa, relacion, mostrarDocente = true, acciones }: {
  programa: ProgramaResponseReducedDTO
  relacion?: ProgramaCarreraResponseDTO
  mostrarDocente?: boolean
  acciones: ReactNode
}) {
  const descripcion = `${programa.materia?.nombre ?? 'Programa'} (${programa.anio ?? ''})`
  const plan = relacion ? `${relacion.carreraNombre ?? ''} - Plan ${relacion.plan?.anio ?? ''}-${relacion.plan?.version ?? ''}` : ''
  return <article aria-label={plan ? `${descripcion}, ${plan}` : descripcion}
    className="min-w-0 space-y-3 rounded-xl border border-border bg-background p-3 shadow-sm [overflow-wrap:anywhere]">
    <header className="flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-semibold leading-snug text-foreground">{programa.materia?.nombre}</h3>
        <p className="text-xs uppercase text-muted-foreground">{programa.materia?.codigo}</p>
      </div>
      <span className="shrink-0 rounded-md bg-muted px-2 py-1 text-sm font-medium">{programa.anio}</span>
    </header>
    {programa.estado && <span className={`inline-block max-w-full rounded-full border px-2 py-1 text-xs font-semibold ${getProgramStateStyles(programa.estado)}`}>
      {getProgramStateLabel(programa.estado)}
    </span>}
    <dl className="min-w-0 space-y-2 text-sm">
      {relacion && <div><dt className="text-xs text-muted-foreground">Carrera - Plan</dt><dd className="font-medium">{plan}</dd></div>}
      {mostrarDocente && <div>
        <dt className="text-xs text-muted-foreground">Docente</dt>
        <dd>{[programa.docenteResponsable?.apellido, programa.docenteResponsable?.nombre].filter(Boolean).join(', ')}
          {programa.docenteResponsable?.legajo && <span className="block text-xs text-muted-foreground">Legajo: {programa.docenteResponsable.legajo}</span>}
        </dd>
      </div>}
      <div><dt className="text-xs text-muted-foreground">Departamento</dt><dd>{programa.materia?.departamento ?? 'N/A'}</dd></div>
    </dl>
    <footer className="min-w-0 border-t border-border pt-3">{acciones}</footer>
  </article>
}
