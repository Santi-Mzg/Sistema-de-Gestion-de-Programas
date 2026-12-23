"use client"

import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarConsultasPrograma } from "@/lib/invalidacion-consultas";
import {
  useDeletePrograma,
  useGetPrograma,
  getGetProgramaQueryKey
} from "@/app/api/generated/client";

import { useState, useMemo, useEffect } from "react"
import { Search, ChevronUp, ChevronDown, FileText, Trash2, Plus } from "lucide-react"
import { EstadoPrograma, ProgramaResponseReducedDTO, Rol } from "@/app/api/generated/model"
import { Button } from "../ui/button"
import { ProgramaAcciones } from "./programa-acciones"
import { useRole } from "@/context/role-context"
import Link from "next/link"
import { customInstance } from "@/app/api/custom-instance"
import { toast } from "@/hooks/use-toast"
import { rutaAccionPrograma } from "@/lib/circuito-programa"
import { useHeader } from "@/context/header-context"
import { getProgramStateLabel, getProgramStateStyles } from "@/lib/utils"
import { PageNavigation } from "../nav/page-nav"
import { useRouter } from "next/navigation"
import { useDept } from "@/context/dept-context"
import { useQueryClient } from "@tanstack/react-query"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import axios from "axios"
import { PDFGeneratorDialog } from "../modals/pdf-generator-dialog";
import { ProgramaCard, ProgramasMobileList } from "./programas-mobile-list"
import { useMobileView } from "@/hooks/use-mobile-view"

type ProgramasListProps = {
  programas?: ProgramaResponseReducedDTO[]
  anio?: number
} & (
  | { esVistaVersiones: true }
  | {
      esVistaVersiones: boolean
      page: number
      pageSize: number
      totalPages: number
      totalElements: number
      onPageChange: (page: number) => void
    }
)

type SortField = "anio" | "nombreMateria" | "estado" | "docenteResponsable" | "nombreDepartamento"
type SortOrder = "asc" | "desc"

export function ProgramasList(props: ProgramasListProps) {
  const { programas = [], esVistaVersiones } = props
  const isMobile = useMobileView()
  const { setHeader, title, subtitle } = useHeader()
  const { activeRole } = useRole()
  const { activeDepartamento } = useDept()
  const queryClient = useQueryClient()
  const { mutateAsync: eliminarPrograma, isPending: eliminando } = useDeletePrograma()
  const [programaAEliminar, setProgramaAEliminar] = useState<ProgramaResponseReducedDTO | null>(null)
  const [programaPDF, setProgramaPDF] = useState<ProgramaResponseReducedDTO | null>(null)
  const [generandoPDF, setGenerandoPDF] = useState(false)
  const deptId = activeDepartamento?.departamentoId
  const puedeEliminar = activeRole === Rol.SECRETARIA
    || activeRole === Rol.SYSTEM_ADMIN
  const puedePDF = activeRole === Rol.SECRETARIA || activeRole === Rol.SYSTEM_ADMIN
  const router = useRouter()
  const [sortField, setSortField] = useState<SortField>(esVistaVersiones ? "anio" : "estado")
  const [sortOrder, setSortOrder] = useState<SortOrder>(esVistaVersiones ? "desc" : "asc")

  const anioListado = props.anio ?? new Date().getFullYear()

  // Una confirmación abierta no se reutiliza después de cambiar de contexto.
  const [previousFormSources, setPreviousFormSources] = useState<[typeof activeRole, typeof deptId] | null>(null)
  if (previousFormSources === null || previousFormSources[0] !== activeRole || previousFormSources[1] !== deptId) {
    setPreviousFormSources([activeRole, deptId])
    setProgramaAEliminar(null)
    setProgramaPDF(null)
  }

  const programaPdfQuery = useGetPrograma(programaPDF?.id ?? 0, {
    query: {
      queryKey: [...getGetProgramaQueryKey(programaPDF?.id ?? 0), { rol: activeRole, departamentoId: deptId }],
      enabled: puedePDF && !!programaPDF?.id,
      retry: false,
    },
  })

  const handleEliminarConfirm = async () => {
    if (!puedeEliminar || !programaAEliminar?.id || programaAEliminar.estado === 'APROBADO' || !deptId || eliminando) return
    const { id } = programaAEliminar
    try {
      await eliminarPrograma({ id })
      setProgramaAEliminar(null)
      await invalidarConsultasPrograma(queryClient, { departamentoId: deptId, programaId: id, eliminado: true })
      if (!props.esVistaVersiones && programas.length === 1 && props.page > 0) props.onPageChange(props.page - 1)
      toast({ title: "✓ Éxito", description: "Programa eliminado exitosamente", variant: "success" })
    } catch (error) {
      const mensaje = axios.isAxiosError(error)
        ? error.response?.data?.errors?.Error || error.response?.data?.message
        : undefined
      toast({ title: "✗ Error", description: mensaje || "No se pudo eliminar el programa. Intente nuevamente.", variant: "destructive" })
    }
  }

  useEffect(() => {
    if (esVistaVersiones) return
    const titulo = `Programas - ${anioListado}`
    const subtitulo = "Gestiona y consulta los programas disponibles"
    if (title === titulo && subtitle === subtitulo) return
    setHeader({ title: titulo, subtitle: subtitulo, icon: FileText })
  }, [esVistaVersiones, anioListado, title, subtitle, setHeader])



  // Filter and sort data
  const sortedPrograms = useMemo(() => {
    const getSortValue = (programa: ProgramaResponseReducedDTO, field: SortField): string => {
      switch (field) {
        case "anio":
          return String(programa.anio ?? "")

        case "nombreMateria":
          return programa.materia?.nombre ?? ""

        case "docenteResponsable":
          return programa.docenteResponsable
            ? `${programa.docenteResponsable.apellido} ${programa.docenteResponsable.nombre}`
            : ""

        case "nombreDepartamento":
          return programa.materia?.departamento ?? ""

        case "estado":
          return getProgramStateLabel(programa.estado as EstadoPrograma) ?? ""

        default:
          return ""
      }
    }

    const sorted = [...programas].sort((a, b) => {
      if (sortField === "anio") {
        const diferencia = (a.anio ?? 0) - (b.anio ?? 0)
        return sortOrder === "asc" ? diferencia : -diferencia
      }
      const aValue = getSortValue(a, sortField)
      const bValue = getSortValue(b, sortField)

      return sortOrder === "asc"
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue)
    })

    return sorted
  }, [programas, sortField, sortOrder])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortOrder("asc")
    }
  }

  const handleGenerarPDF = async (planIds?: number[]) => {
    const programaId = programaPDF?.id;
    if (!puedePDF || !programaId || generandoPDF || planIds?.length === 0) return;
    setGenerandoPDF(true);
    const ventana = window.open('about:blank', '_blank');
    try {
      const contenido = await customInstance<Blob>({
        url: '/api/programas/' + programaId + '/pdf', responseType: 'blob',
        ...(planIds ? { params: { planIds: planIds.join(',') } } : {}),
      });
      const url = URL.createObjectURL(contenido);
      if (ventana) ventana.location.href = url;
      else { const enlace = document.createElement('a'); enlace.href = url; enlace.download = 'programa.pdf'; enlace.click(); }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      setProgramaPDF(null);
    } catch {
      ventana?.close();
      toast({ title: 'No se pudo generar el PDF', description: 'Compruebe que el programa esté aprobado y su rol tenga permiso.', variant: 'destructive' });
    } finally {
      setGenerandoPDF(false);
    }
  };

  const renderAcciones = (programa: ProgramaResponseReducedDTO) => <ProgramaAcciones
    descripcion={`${programa.materia?.nombre ?? 'la materia'} (${programa.anio ?? ''})`}
    revision={(activeRole === 'SECRETARIA' && programa.estado === 'PENDIENTE_DE_SECRETARIA_FINAL') || activeRole === 'COORDINADOR_AREA'}
    onContinuar={rutaAccionPrograma(activeRole, programa.estado, programa.id)
      ? () => router.push(rutaAccionPrograma(activeRole, programa.estado, programa.id)!) : undefined}
    onVer={() => router.push(`/programas/${programa.id}`)}
    onHistorial={() => router.push(`/programas/${programa.id}/historial-estados`)}
    onVersiones={!esVistaVersiones ? () => router.push(`/programas/materia/${programa.materia?.id}/versiones`) : undefined}
    onPdf={puedePDF && programa.estado === 'APROBADO' ? () => setProgramaPDF(programa) : undefined}
    onEliminar={puedeEliminar && programa.estado !== 'APROBADO' ? () => setProgramaAEliminar(programa) : undefined}
    eliminarDeshabilitado={eliminando || !programa.id || !deptId}
  />

  const resultadoVacio = <div className="flex flex-col items-center justify-center gap-2">
    <Search size={32} className="opacity-40" />
    <p className="text-base">{esVistaVersiones
      ? "Esta materia no tiene programas disponibles para el rol y departamento activos."
      : "No se encontraron programas con los filtros seleccionados"}</p>
    {!esVistaVersiones && activeRole === Rol.ADMINISTRACION && <Link href="/programas/crear">
      <Button className="h-9" size="sm"><Plus size={16} className="mr-1" />Nuevo programa</Button>
    </Link>}
  </div>

  return (
    <div className="w-full bg-background">
      <div className="max-w-full mx-auto">

        {/* Results Count */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 text-sm text-muted-foreground">
              {props.esVistaVersiones ? (
                <span>{programas.length} {programas.length === 1 ? "programa" : "programas"} de esta materia</span>
              ) : programas.length > 0 && (
                <span>
                  Mostrando{" "}
                  <span className="font-medium text-foreground">
                    {props.page * props.pageSize + 1}
                  </span>
                  {" – "}
                  <span className="font-medium text-foreground">
                    {Math.min((props.page + 1) * props.pageSize, props.totalElements)}
                  </span>
                  {" de "}
                  <span className="font-medium text-foreground">
                    {props.totalElements}
                  </span>{" "}
                  programas
                </span>
              )}
          </div>
          {!esVistaVersiones && activeRole === Rol.ADMINISTRACION && <div className="ml-auto flex shrink-0 justify-end">
            <Button size="sm" onClick={() => router.push('/programas/crear')}>
              <Plus size={16} />Nuevo programa
            </Button>
          </div>}
        </div>

        <div className={isMobile ? 'min-w-0' : 'min-w-0 overflow-hidden border rounded-xl shadow-sm'}>
          {isMobile ? <ProgramasMobileList<SortField> sortField={sortField} sortOrder={sortOrder} onSort={handleSort} vacio={resultadoVacio}
            opciones={[
              { value: 'anio', label: 'Año' }, { value: 'nombreMateria', label: 'Materia' },
              ...(activeRole !== Rol.DOCENTE ? [{ value: 'docenteResponsable' as const, label: 'Docente' }] : []),
              { value: 'nombreDepartamento', label: 'Departamento' }, { value: 'estado', label: 'Estado' },
            ]}>
            {sortedPrograms.map(programa => <ProgramaCard key={programa.id} programa={programa}
              mostrarDocente={activeRole !== Rol.DOCENTE} acciones={renderAcciones(programa)} />)}
          </ProgramasMobileList> : <div className="overflow-x-auto" role="region" aria-label="Tabla de programas" tabIndex={0}>
          <table className="w-full min-w-[48rem] text-sm border-collapse">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold w-16">
                  <button
                    onClick={() => handleSort("anio")}
                    className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                  >
                    Año
                    {sortField === "anio" &&
                      (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </button>
                </th>
                <th className="px-3 py-2 text-left font-semibold">
                  <button
                    onClick={() => handleSort("nombreMateria")}
                    className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                  >
                    Materia
                    {sortField === "nombreMateria" &&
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
              {sortedPrograms.length > 0 ? (
                sortedPrograms.map((programa) => (
                  <tr
                    key={programa.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-3 py-1.5">{programa.anio}</td>
                    <td className="px-3 py-1.5">
                      <div className="font-medium leading-tight">{programa.materia?.nombre}</div>
                      <div className="text-xs text-muted-foreground uppercase">{programa.materia?.codigo}</div>
                    </td>
                    {activeRole !== Rol.DOCENTE &&
                      <td className="px-3 py-1.5 text-xs">{programa.docenteResponsable?.apellido}, {programa.docenteResponsable?.nombre} (Legajo: {programa.docenteResponsable?.legajo})</td>
                    }
                    <td className="px-3 py-1.5 text-xs text-muted-foreground">{programa.materia?.departamento}</td>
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
                    {resultadoVacio}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          </div>}
          {!props.esVistaVersiones && <PageNavigation
            page={props.page}
            totalPages={props.totalPages}
            totalElements={props.totalElements}
            pageSize={props.pageSize}
            onPageChange={props.onPageChange}
            itemLabel="programas"
          />}
        </div>
      </div>
      {puedePDF && programaPDF && (
        <PDFGeneratorDialog
          key={programaPDF.id}
          open
          onOpenChange={open => {
            if (!open) setProgramaPDF(null)
          }}
          bloques={programaPdfQuery.data?.bloqueMultiple ?? []}
          cargando={programaPdfQuery.isLoading || programaPdfQuery.isFetching}
          error={programaPdfQuery.isError}
          generando={generandoPDF}
          onReintentar={() => { void programaPdfQuery.refetch() }}
          onGenerar={planIds => { void handleGenerarPDF(planIds) }}
        />
      )}
      {puedeEliminar && (
        <Dialog open={programaAEliminar !== null} onOpenChange={open => {
          if (!open && !eliminando) setProgramaAEliminar(null)
        }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-destructive flex items-center gap-2">
                <Trash2 size={24} />
                Confirmar eliminación
              </DialogTitle>
              <DialogDescription className="text-base pt-2">
                ¿Estás seguro de que deseas eliminar el programa de{" "}
                <span className="font-semibold text-foreground">{programaAEliminar?.materia?.nombre}</span>
                {" del año "}<span className="font-semibold text-foreground">{programaAEliminar?.anio}</span>?
              </DialogDescription>
            </DialogHeader>
            <div className="bg-destructive/10 border-2 border-destructive/20 rounded-lg p-4 my-4">
              <p className="text-sm text-foreground">
                Esta acción no se puede deshacer. Se eliminarán el programa, su historial y sus decisiones relacionadas.
                Los borradores se conservarán.
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setProgramaAEliminar(null)}
                disabled={eliminando} className="border-2">Cancelar</Button>
              <LoadingButton
                type="button"
                variant="destructive"
                onClick={handleEliminarConfirm}
                disabled={eliminando}
                className="bg-destructive"
                loading={eliminando}
                loadingText="Eliminando..."
              >
                Eliminar programa
              </LoadingButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
