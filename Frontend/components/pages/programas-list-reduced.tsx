"use client"

import { useState } from "react"
import { Search, ChevronUp, ChevronDown } from "lucide-react"
import { EstadoPrograma, ProgramaResponseReducedDTO, Rol } from "@/app/api/generated/model"
import { ProgramaAcciones } from './programa-acciones';
import { useRole } from "@/context/role-context";
import { getProgramStateLabel, getProgramStateStyles } from "@/lib/utils";
import { PageNavigation } from "../nav/page-nav";
import { ProgramaCard, ProgramasMobileList } from "./programas-mobile-list"
import { useMobileView } from "@/hooks/use-mobile-view"

interface ProgramasListProps {
  programas?: ProgramaResponseReducedDTO[]
  page: number
  pageSize: number
  totalPages: number
  totalElements: number
  onPageChange: (page: number) => void
  onRowClick: (programaId: number) => void;
}

type SortField = "materia" | "estado" | "docenteResponsable" | "nombreDepartamento"
type SortOrder = "asc" | "desc"

export function ProgramasListReduced({ 
  programas = [],
  page,
  pageSize,
  totalPages,
  totalElements,
  onPageChange,  
  onRowClick
}: ProgramasListProps) {
  const { activeRole } = useRole();
  const isMobile = useMobileView()
  const [sortField, setSortField] = useState<SortField>("estado")
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc")

  const handleSort = (field: SortField) => {
      if (sortField === field) {
        setSortOrder(sortOrder === "asc" ? "desc" : "asc")
      } else {
        setSortField(field)
        setSortOrder("asc")
      }
    }

    const sortedProgramas = [...programas].sort((a, b) => {
    let valueA = ""
    let valueB = ""

    switch (sortField) {
      case "materia":
        valueA = a.materia?.nombre ?? ""
        valueB = b.materia?.nombre ?? ""
        break

      case "estado":
        valueA = a.estado ?? ""
        valueB = b.estado ?? ""
        break

      case "docenteResponsable":
        valueA = `${a.docenteResponsable?.apellido ?? ""} ${a.docenteResponsable?.nombre ?? ""}`
        valueB = `${b.docenteResponsable?.apellido ?? ""} ${b.docenteResponsable?.nombre ?? ""}`
        break

      case "nombreDepartamento":
        valueA = a.materia?.departamento ?? ""
        valueB = b.materia?.departamento ?? ""
        break
    }

    const comparison = valueA.localeCompare(valueB, "es", {
      sensitivity: "base",
    })

    return sortOrder === "asc" ? comparison : -comparison
  })

  const renderAcciones = (programa: ProgramaResponseReducedDTO) => <ProgramaAcciones
    descripcion={`${programa.materia?.nombre ?? 'la materia'} (${programa.anio ?? ''})`}
    revision={(activeRole === 'SECRETARIA' && programa.estado === 'PENDIENTE_DE_SECRETARIA_FINAL') || activeRole === 'COORDINACION_COMISION_CURRICULAR' || activeRole === 'COORDINADOR_AREA'}
    onContinuar={() => onRowClick(programa.id!)}
  />

  return (
    <div className="w-full bg-background">
     {/* Results Count */}
        <div className="mb-4 text-sm text-muted-foreground">
            {programas.length > 0 && (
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
            )}
        </div>

        <div className={isMobile ? 'min-w-0' : 'min-w-0 overflow-hidden border rounded-xl shadow-sm'}>
          {isMobile ? <ProgramasMobileList<SortField> sortField={sortField} sortOrder={sortOrder} onSort={handleSort}
            vacio="Sin programas pendientes"
            opciones={[
              { value: 'materia', label: 'Materia' },
              ...(activeRole !== Rol.DOCENTE ? [{ value: 'docenteResponsable' as const, label: 'Docente' }] : []),
              { value: 'nombreDepartamento', label: 'Departamento' }, { value: 'estado', label: 'Estado' },
            ]}>
            {sortedProgramas.map(programa => <ProgramaCard key={programa.id} programa={programa}
              mostrarDocente={activeRole !== Rol.DOCENTE} acciones={renderAcciones(programa)} />)}
          </ProgramasMobileList> : <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">
                  <button
                    onClick={() => handleSort("materia")}
                    className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                  >
                    Materia
                    {sortField === "materia" &&
                      (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </button>
                </th>
                {activeRole !== Rol.DOCENTE &&
                  <th className="px-3 py-2 text-left font-semibold">
                    <button
                      onClick={() => handleSort("docenteResponsable")}
                      className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                    >
                      Docente
                      {sortField === "docenteResponsable" &&
                        (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                    </button>
                  </th>
                }
                <th className="px-3 py-2 text-left font-semibold">
                  <button
                    onClick={() => handleSort("nombreDepartamento")}
                    className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                  >
                    Departamento
                    {sortField === "nombreDepartamento" &&
                      (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </button>
                </th>
                <th className="px-3 py-2 text-left font-semibold">
                  <button
                    onClick={() => handleSort("estado")}
                    className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                  >
                    Estado
                    {sortField === "estado" &&
                      (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </button>
                </th>
                <th className="px-3 py-2 text-center font-semibold w-40">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sortedProgramas.length > 0 ? (
                sortedProgramas.map((programa) => (
                  <tr
                    key={programa.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-3 py-1.5">
                      <div className="font-medium leading-tight">{programa.materia?.nombre}</div>
                      <div className="text-xs text-muted-foreground uppercase">{programa.materia?.codigo}</div>
                    </td>
                    {activeRole !== Rol.DOCENTE &&
                      <td className="px-3 py-1.5 test-xs text-muted-foreground">{programa.docenteResponsable?.apellido}, {programa.docenteResponsable?.nombre} (Legajo: {programa.docenteResponsable?.legajo})</td>
                    }
                    <td className="px-3 py-1.5 text-xs text-muted-foreground">
                        {programa.materia?.departamento || "N/A"}
                    </td>
                    <td className="px-3 py-1.5">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border shadow-sm ${
                          getProgramStateStyles(programa.estado as EstadoPrograma) || "border-gray-300 bg-gray-50 text-gray-600"
                        }`}
                      >
                        {getProgramStateLabel(programa.estado as EstadoPrograma)}
                      </span> 
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      {renderAcciones(programa)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Search size={32} className="opacity-40" />
                      <p className="text-base">Sin programas pendientes</p>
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
  )
}
