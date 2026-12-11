"use client"

import { useId, type ReactNode } from 'react'
import { ArrowDownAZ, ArrowUpAZ } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { singleLineFieldStyles } from '@/lib/form-field-styles'

/** Presentación común; las listas resuelven datos, permisos y acciones. */
export function EntityMobileCard({ nombre, subtitulo, detalles = [], acciones }: {
  nombre?: string
  subtitulo?: ReactNode
  detalles?: { label: string; value: ReactNode }[]
  acciones?: ReactNode
}) {
  return <article aria-label={nombre}
    className="min-w-0 space-y-3 rounded-xl border border-border bg-background p-3 shadow-sm [overflow-wrap:anywhere]">
    <header>
      <h3 className="font-semibold leading-snug text-foreground">{nombre}</h3>
      {subtitulo && <div className="text-xs text-muted-foreground">{subtitulo}</div>}
    </header>
    {detalles.length > 0 && <dl className="min-w-0 space-y-2 text-sm">
      {detalles.map(({ label, value }) => <div key={label}>
        <dt className="text-xs text-muted-foreground">{label}</dt><dd>{value}</dd>
      </div>)}
    </dl>}
    {acciones && <footer className="min-w-0 border-t border-border pt-3">{acciones}</footer>}
  </article>
}

/** Conserva el ordenamiento de la tabla cuando sus encabezados no se muestran. */
export function MobileListSort<T extends string>({ opciones, sortField, sortOrder, onSort }: {
  opciones: { value: T; label: string }[]
  sortField: T
  sortOrder: 'asc' | 'desc'
  onSort: (field: T) => void
}) {
  const id = useId()
  return <div className="flex min-w-0 items-end gap-2">
    <div className="min-w-0 flex-1 space-y-2">
      <Label htmlFor={id}>Ordenar por</Label>
      <select id={id} value={sortField} onChange={event => onSort(event.target.value as T)}
        className={cn(singleLineFieldStyles, 'h-11 truncate bg-background px-3 text-base')}>
        {opciones.map(opcion => <option key={opcion.value} value={opcion.value}>{opcion.label}</option>)}
      </select>
    </div>
    <Button type="button" variant="outline" size="icon" className="size-11"
      aria-label={sortOrder === 'asc' ? 'Orden ascendente, cambiar a descendente' : 'Orden descendente, cambiar a ascendente'}
      onClick={() => onSort(sortField)}>
      {sortOrder === 'asc' ? <ArrowDownAZ /> : <ArrowUpAZ />}
    </Button>
  </div>
}
