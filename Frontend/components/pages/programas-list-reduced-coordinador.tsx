"use client"

import { useState } from "react"
import { ChevronUp, ChevronDown } from "lucide-react"
import { ProgramaResponseDTO } from "@/app/api/generated/model"
import { useDept } from "@/context/dept-context";
import { useRouter } from "next/navigation"
import { ProgramaAcciones } from './programa-acciones';
import { PageNavigation } from "../nav/page-nav";
import { ProgramaCard, ProgramasMobileList } from "./programas-mobile-list"
import { useMobileView } from "@/hooks/use-mobile-view"

interface ProgramasListProps {
  programas?: ProgramaResponseDTO[],
  page: number  
  pageSize: number
  totalPages: number
  totalElements: number
  onPageChange: (page: number) => void
}

type SortField = "materia" | "carreraPlan" | "nombreDepartamento" | "docenteResponsable"
type SortOrder = "asc" | "desc"

export function ProgramasListReducedCoord({ 
  programas = [],
  page,
  pageSize,
  totalPages,
  totalElements,
  onPageChange,  
}: ProgramasListProps) {
  const { activeDepartamento } = useDept();
  const isMobile = useMobileView()
  const router = useRouter();
  const [sortField, setSortField] = useState<SortField>("carreraPlan")
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc")

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortField(field); setSortOrder("asc")
    }
  }

  // 1. Aplanamos la lista para tener una fila por cada carrera/plan
const programasAplanados = programas.flatMap((programa) => {
  const planesAsignados = programa.bloqueMultiple?.filter(b => 
    activeDepartamento?.carrerasComoComision?.includes(b.carreraNombre!)
  ) || [];
  
  return planesAsignados
    .filter(p => !p.aprobadoPorComision)
    .map(relacion => ({
      ...programa,
      relacionEspecifica: relacion // Guardamos la relación para el render
    }));
});

// 2. Aplicamos el ordenamiento
const programasOrdenados = [...programasAplanados].sort((a, b) => {
  let valueA: string = "";
  let valueB: string = "";

  switch (sortField) {
    case "materia":
      valueA = a.materia?.nombre || "";
      valueB = b.materia?.nombre || "";
      break;
    case "docenteResponsable":
      valueA = a.docenteResponsable?.apellido || "";
      valueB = b.docenteResponsable?.apellido || "";
      break;
    case "carreraPlan":
      valueA = a.relacionEspecifica.carreraNombre || "";
      valueB = b.relacionEspecifica.carreraNombre || "";
      break;
    case "nombreDepartamento":
      valueA = a.materia?.departamento || "";
      valueB = b.materia?.departamento || "";
      break;
  }

  const comparison = valueA.localeCompare(valueB);
  return sortOrder === "asc" ? comparison : -comparison;
});

  const renderAcciones = (item: (typeof programasOrdenados)[number]) => <ProgramaAcciones
    descripcion={`${item.materia?.nombre ?? 'la materia'} (${item.anio ?? ''}), ${item.relacionEspecifica.carreraNombre ?? ''}`}
    revision
    onContinuar={() => router.push(`/programas/${item.id}/revision/comision/${item.relacionEspecifica.plan?.id}`)}
  />

  return (
    <div className="w-full bg-background">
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

      <div className={isMobile ? 'min-w-0' : 'min-w-0 overflow-hidden border-2 border-border rounded-xl shadow-sm'}>
        {isMobile ? <ProgramasMobileList<SortField> sortField={sortField} sortOrder={sortOrder} onSort={handleSort}
          vacio="No hay programas pendientes de revisión."
          opciones={[
            { value: 'materia', label: 'Materia' }, { value: 'docenteResponsable', label: 'Docente' },
            { value: 'carreraPlan', label: 'Carrera - Plan' }, { value: 'nombreDepartamento', label: 'Departamento' },
          ]}>
          {programasOrdenados.map(item => <ProgramaCard key={`${item.id}-${item.relacionEspecifica.plan?.id}`}
            programa={item} relacion={item.relacionEspecifica} acciones={renderAcciones(item)} />)}
        </ProgramasMobileList> : <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead className="bg-primary text-primary-foreground">
            <tr>
              <th className="px-3 py-1.5 text-left w-1/4">
                <button onClick={() => handleSort("materia")} className="flex items-center gap-2 font-semibold hover:opacity-80 transition-opacity">
                  Materia {sortField === "materia" && (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                </button>
              </th>
              <th className="px-3 py-1.5 text-left w-1/4">
                <button
                  onClick={() => handleSort("docenteResponsable")}
                  className="flex items-center gap-2 font-semibold hover:opacity-80 transition-opacity"
                >
                  Docente
                  {sortField === "docenteResponsable" &&
                    (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                </button>
              </th>
              <th className="px-3 py-1.5 text-left w-1/4">
                <button onClick={() => handleSort("carreraPlan")} className="flex items-center gap-2 font-semibold hover:opacity-80 transition-opacity">
                  Carrera - Plan {sortField === "carreraPlan" && (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                </button>
              </th>
              <th className="px-3 py-1.5 text-left">
                <button onClick={() => handleSort("nombreDepartamento")} className="flex items-center gap-2 font-semibold hover:opacity-80 transition-opacity">
                  Departamento {sortField === "nombreDepartamento" && (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                </button>
              </th>
              <th className="px-3 py-1.5 text-center">Acciones</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-border">
            {programasOrdenados.length > 0 ? (
              programasOrdenados.map((item) => {
                const programa = item;
                const relacion = item.relacionEspecifica;

                return (
                  <tr key={`${programa.id}-${relacion.plan?.id}`} className="transition-colors border-b border-border last:border-0">
                    <td className="px-3 py-1.5">
                      <div className="font-medium text-foreground">{programa.materia?.nombre}</div>
                      <div className="text-xs text-muted-foreground">{programa.materia?.codigo}</div>
                    </td>

                    <td className="px-3 py-1.5 text-foreground/80">{programa.docenteResponsable?.apellido}, {programa.docenteResponsable?.nombre} (Legajo: {programa.docenteResponsable?.legajo})</td>

                    <td className="px-3 py-1.5 align-middle">
                      <div className="flex flex-col">
                        <span className="font-semibold text-primary text-sm">{relacion.carreraNombre}</span>
                        <span className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-100 px-1.5 py-0.5 rounded w-fit mt-1">
                          Plan {relacion.plan?.anio} — Versión {relacion.plan?.version}
                        </span>
                      </div>
                    </td>

                    <td className="px-3 py-1.5 align-middle">
                      <span className="text-sm font-medium text-foreground/80">
                        {programa.materia?.departamento || "N/A"}
                      </span>
                    </td>

                    <td className="px-3 py-1.5 align-middle text-right">
                      {renderAcciones(item)}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={4} className="px-6 py-12 text-center text-muted-foreground italic">
                  No hay programas pendientes de revisión.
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
