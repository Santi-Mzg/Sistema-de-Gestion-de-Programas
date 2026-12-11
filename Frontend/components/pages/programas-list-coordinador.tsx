"use client"

import { useState, useMemo, useEffect } from "react"
import { Search, ChevronUp, ChevronDown, FileText } from "lucide-react"
import { ProgramaResponseDTO, EstadoPrograma } from "@/app/api/generated/model"
import { ProgramaAcciones } from "./programa-acciones"
import { usePathname, useRouter } from "next/navigation"
import { useHeader } from "@/context/header-context"
import { getProgramStateLabel, getProgramStateStyles } from "@/lib/utils"
import { useDept } from "@/context/dept-context"
import { PageNavigation } from "../nav/page-nav"
import { ProgramaCard, ProgramasMobileList } from "./programas-mobile-list"
import { useMobileView } from "@/hooks/use-mobile-view"

interface ProgramasListProps {
  programas?: ProgramaResponseDTO[]
  anio?: number
  page: number
  pageSize: number
  totalPages: number
  totalElements: number
  filterCarreraPlan: string
  onPageChange: (page: number) => void
}

type SortField = "anio" | "nombreMateria" | "carreraPlan" | "estado" | "docenteResponsable" | "nombreDepartamento"
type SortOrder = "asc" | "desc"

export function ProgramasListCoordinador({
    programas = [],
    anio = new Date().getFullYear(),
    page,
    pageSize,
    totalPages,
    totalElements,
    filterCarreraPlan,
    onPageChange,
  }: ProgramasListProps) {
  const { setHeader, title, subtitle } = useHeader()
  const isMobile = useMobileView()
  const { activeDepartamento } = useDept()
  const router = useRouter()
  const [sortField, setSortField] = useState<SortField>("estado")
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc")

  const pathname = usePathname()
  const esVistaVersiones = pathname.includes("/versiones")

  
  useEffect(() => {
    const titulo = `Programas - ${anio}`
    const subtitulo = "Gestiona y consulta los programas disponibles"
    if (title === titulo && subtitle === subtitulo) return
    setHeader({
      title: titulo,
      subtitle: subtitulo,
      icon: FileText,
    })
  }, [anio, title, subtitle, setHeader])

  // Filter and sort data
  const rowsDisplay = useMemo(() => {
    const flattened = programas.flatMap((programa) => {
      const relaciones = programa.bloqueMultiple?.filter((relacion) => {
        const carreraNombre = relacion.carreraNombre

        if (!carreraNombre) {
          return false
        }

        // Solo carreras de las que este usuario es coordinador
        const esCarreraCoordinada =
          activeDepartamento?.carrerasComoComision?.includes(carreraNombre)

        if (!esCarreraCoordinada) {
          return false
        }

        // Si seleccionó una carrera específica, mostramos solo esa
        if (
          filterCarreraPlan !== "todos" &&
          carreraNombre !== filterCarreraPlan
        ) {
          return false
        }

        return true
      }) ?? []

      return relaciones.map((relacion) => ({
        ...programa,
        relacionEspecifica: relacion,
      }))
    })

    return [...flattened].sort((a, b) => {
      let valueA: string = "";
      let valueB: string = "";

      switch (sortField) {
        case "anio": valueA = String(a.anio); valueB = String(b.anio); break;
        case "estado":
          valueA = getProgramStateLabel(a.estado as EstadoPrograma);
          valueB = getProgramStateLabel(b.estado as EstadoPrograma);
          break;
        case "nombreMateria": valueA = a.materia?.nombre || ""; valueB = b.materia?.nombre || ""; break;
        case "docenteResponsable": valueA = a.docenteResponsable?.apellido || ""; valueB = b.docenteResponsable?.apellido || ""; break;
        case "carreraPlan": valueA = a.relacionEspecifica.carreraNombre || ""; valueB = b.relacionEspecifica.carreraNombre || ""; break;
        case "nombreDepartamento": valueA = a.materia?.departamento || ""; valueB = b.materia?.departamento || ""; break;
      }

      const comparison = valueA.localeCompare(valueB);
      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [
    programas,
    sortField,
    sortOrder,
    filterCarreraPlan,
    activeDepartamento?.carrerasComoComision,
  ])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortOrder("asc")
    }
  }

  const renderAcciones = (item: (typeof rowsDisplay)[number]) => <ProgramaAcciones
    descripcion={`${item.materia?.nombre ?? 'la materia'} (${item.anio ?? ''})`}
    onVer={() => router.push(`/programas/${item.id}`)}
    onHistorial={() => router.push(`/programas/${item.id}/historial-estados`)}
    onVersiones={!esVistaVersiones ? () => router.push(`/programas/materia/${item.materia?.id}/versiones`) : undefined}
  />

  return (
    <div className="w-full bg-background">
      <div className="max-w-full mx-auto">
        {/* Results Count */}
        <div className="mb-4 text-sm text-muted-foreground">
          <span>
            Mostrando{" "}
            <span className="font-medium text-foreground">
              {page * pageSize + 1}
            </span>
            {" – "}
            <span className="font-medium text-foreground">
              {Math.min((page + 1) * pageSize, totalElements)}
            </span>
            {" de "}
            <span className="font-medium text-foreground">
              {totalElements}
            </span>{" "}
            programas
          </span>
        </div>

        <div className={isMobile ? 'min-w-0' : 'min-w-0 overflow-hidden rounded-xl shadow-sm'}>
          {isMobile ? <ProgramasMobileList<SortField> sortField={sortField} sortOrder={sortOrder} onSort={handleSort}
            vacio="No se encontraron programas con los filtros seleccionados"
            opciones={[
              { value: 'anio', label: 'Año' }, { value: 'nombreMateria', label: 'Materia' },
              { value: 'docenteResponsable', label: 'Docente' }, { value: 'carreraPlan', label: 'Carrera - Plan' },
              { value: 'nombreDepartamento', label: 'Departamento' }, { value: 'estado', label: 'Estado' },
            ]}>
            {rowsDisplay.map(item => <ProgramaCard key={`${item.id}-${item.relacionEspecifica.plan?.id}`}
              programa={item} relacion={item.relacionEspecifica} acciones={renderAcciones(item)} />)}
          </ProgramasMobileList> : <div className="overflow-x-auto" role="region" aria-label="Tabla de programas por carrera y plan" tabIndex={0}>
          <table className="w-full min-w-[56rem] text-sm border-collapse">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                {[
                  { id: "anio", label: "Año" },
                  { id: "nombreMateria", label: "Materia" },
                  { id: "docenteResponsable", label: "Docente" },
                  { id: "carreraPlan", label: "Carrera - Plan" },
                  { id: "nombreDepartamento", label: "Departamento" },
                  { id: "estado", label: "Estado" }
                ].map((col) => (
                  <th key={col.id} className="px-3 py-3 text-left font-semibold">
                    <button
                      onClick={() => handleSort(col.id as SortField)}
                      className="flex items-center gap-1 hover:opacity-80 transition-opacity"
                    >
                      {col.label}
                      {sortField === col.id && (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                    </button>
                  </th>
                ))}
                <th className="px-3 py-3 text-center font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rowsDisplay.length > 0 ? (
                rowsDisplay.map((item) => (
                  <tr key={`${item.id}-${item.relacionEspecifica.plan?.id}`} className="hover:bg-muted/30 transition-colors">
                    <td className="px-3 py-2">{item.anio}</td>
                    <td className="px-3 py-2">
                      <div className="font-medium leading-tight">{item.materia?.nombre}</div>
                      <div className="text-xs text-muted-foreground uppercase">{item.materia?.codigo}</div>
                    </td>
                    <td className="px-3 py-2 text-xs">
                      {item.docenteResponsable?.apellido}, {item.docenteResponsable?.nombre} (Legajo: {item.docenteResponsable?.legajo})
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex flex-col">
                        <span className="font-semibold text-primary text-xs">{item.relacionEspecifica.carreraNombre}</span>
                        <span className="text-[10px] font-medium text-amber-700 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded w-fit mt-1">
                          Plan {item.relacionEspecifica.plan?.anio} — v{item.relacionEspecifica.plan?.version}
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">{item.materia?.departamento}</td>
                    <td className="px-3 py-2">
                      <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold border-2 ${getProgramStateStyles(item.estado as EstadoPrograma)}`}>
                        {getProgramStateLabel(item.estado as EstadoPrograma)}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {renderAcciones(item)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Search size={32} className="opacity-40" />
                      <p className="text-base">No se encontraron programas con los filtros seleccionados</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>}
          <PageNavigation 
            page={page}   
            totalPages={totalPages}
            totalElements={totalElements}
            pageSize={pageSize}
            onPageChange={onPageChange}
            itemLabel = "programas"
          />
        </div>
      </div>
    </div>
  )
}
