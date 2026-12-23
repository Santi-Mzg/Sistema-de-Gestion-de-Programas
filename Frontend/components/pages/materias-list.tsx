"use client"

import { EntityListSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioMateria } from "@/lib/invalidacion-consultas";

import { useState, useMemo, useEffect } from "react"
import { useMobileView } from "@/hooks/use-mobile-view"
import { EntityMobileCard, MobileListSort } from "./entity-mobile-card"
import { Search, ChevronUp, ChevronDown, Filter, Edit2, Trash2, Eye, Plus, AlertCircle, BookOpen, BookOpenText } from "lucide-react"
import { Input } from "@/components/ui/input"
import { MateriaResponseDTO, Rol } from "@/app/api/generated/model"
import { Button } from "../ui/button"
import { useDeleteMateria } from "@/app/api/generated/client"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useRole } from "@/context/role-context"
import { toast } from "@/hooks/use-toast"
import { useHeader } from "@/context/header-context"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query";
import { useDept } from "@/context/dept-context"
import { PageNavigation } from "../nav/page-nav"

interface MateriasListProps {
  materias?: MateriaResponseDTO[]
  page: number
  pageSize: number
  totalPages: number
  totalElements: number
  onPageChange: (page: number) => void
}

type SortField = "nombre" | "codigo" | "area"
type SortOrder = "asc" | "desc"

export function MateriasList({ 
  materias = [],
  page,
  pageSize,
  totalPages,
  totalElements,
  onPageChange  
 }: MateriasListProps) {
  const { setHeader } = useHeader()
  const isMobile = useMobileView()
  const { activeRole } = useRole()
  const { activeDepartamento } = useDept()
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedMateria, setSelectedMateria] = useState<MateriaResponseDTO | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()
  const queryClient = useQueryClient();
  const [sortField, setSortField] = useState<SortField>("nombre")
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc")


  useEffect(() => {
    setHeader({
      title: `Materias departamentales`,
      subtitle: "Gestiona y consulta todas las materias del departamento",
      icon: BookOpenText,
    })
  }, [])


  const handleDeleteClick = (materia: MateriaResponseDTO) => {
    setSelectedMateria(materia)
    setDeleteDialogOpen(true)
  }

  const sortedMaterias = useMemo(() => {
    const getSortValue = (materia: MateriaResponseDTO, field: SortField): string => {
      switch (field) {
        case "nombre":
          return String(materia.nombre ?? "")

        case "codigo":
          return materia.codigo ?? ""

        case "area":
          return materia.area ?? ""

        default:
          return ""
      }
    }

    const sorted = materias.sort((a, b) => {
      const aValue = getSortValue(a, sortField)
      const bValue = getSortValue(b, sortField)

      return sortOrder === "asc"
        ? aValue.localeCompare(bValue)
        : bValue.localeCompare(aValue)
    })

    return sorted
  }, [materias, sortField, sortOrder])

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortOrder("asc")
    }
  }

  const { mutate, isPending } = useDeleteMateria({
    mutation: {
        onSuccess: async (_, variables) => {
          toast({
            title: "✓ Éxito",
            description: "Materia eliminada exitosamente",
            variant: "success",
          })

          await invalidarCambioMateria(queryClient, { departamentoId: activeDepartamento!.departamentoId!, materiaId: variables.id, eliminado: true });
        },
        onError: (error: unknown) => {

          let errorMessage = "Ocurrió un error inesperado";

          if (axios.isAxiosError(error)) {
            const backendError = error.response?.data;
            
            errorMessage = backendError?.errors?.Error || 
                          backendError?.message || 
                          "Ocurrió un error inesperado";
          } else if (error instanceof Error) {
            errorMessage = error.message;
          }

          toast({
            title: "✗ Error",
            description: errorMessage,
            variant: "destructive",
          })
        },
    }
  });

  const handleDeleteConfirm = async () => {
    if (!selectedMateria?.id) return

    setIsSubmitting(true)
    try {

      mutate({ id: selectedMateria.id });

      setDeleteDialogOpen(false)
      setSelectedMateria(null)
    } catch (error) {
      console.error("Error deleting materia:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

    if (!activeRole) {
      return(
        <EntityListSkeleton entity="materias" role={activeRole} label="Cargando datos de las materias..." />
      )
    }


  const renderAcciones = (materia: MateriaResponseDTO) => <div className="flex flex-wrap items-center justify-end gap-2 md:justify-center">
    <Button
      size="sm"
      variant="outline"
      onClick={() => router.push(`/materias/${materia.id}`)}
      className="h-11 md:h-8 border-2 hover:bg-primary hover:text-primary-foreground"
    >
      <Eye size={16} className="mr-1" />
      Ver
    </Button>
    {(activeRole === 'SYSTEM_ADMIN' || activeRole === 'DIRECCION_ADMINISTRATIVA' || activeRole === 'SECRETARIA' || activeRole === 'ADMINISTRACION') && (
      <Button
        size="sm"
        variant="outline"
        onClick={() => handleDeleteClick(materia)}
        className="h-11 md:h-8 border-2 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
      >
        <Trash2 size={16} className="mr-1" />
        Eliminar
      </Button>
    )}
  </div>

  const resultadoVacio = <div className="flex flex-col items-center justify-center gap-3">
    <Search size={48} className="opacity-40" />
    <p className="text-lg font-medium">No se encontraron materia</p>
      {(activeRole === Rol.ADMINISTRACION ||
        activeRole === Rol.SECRETARIA ||
        activeRole === Rol.DIRECCION_ADMINISTRATIVA ||
        activeRole === Rol.SYSTEM_ADMIN) &&
        <Link href="/materias/crear">
          <Button>Crear materia</Button>
        </Link>
      }
  </div>

  return (
    <div className="w-full bg-background">
      <div className="min-w-0 p-0 md:p-8 max-w-7xl mx-auto">
        {/* Search and Filters Section */}

        {/* Results Count */}
        <div className="mb-4 text-sm text-muted-foreground">
            {materias.length > 0 && (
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
                materias
              </span>
            )}
        </div>

        {/* Table */}
        <div className={isMobile ? 'min-w-0' : 'min-w-0 overflow-hidden border rounded-xl shadow-sm'}>
          {isMobile ? sortedMaterias.length > 0 ? <div className="min-w-0 space-y-3" role="region" aria-label="Materias">
              <MobileListSort<SortField> opciones={[{ value: 'nombre', label: 'Nombre' }, { value: 'codigo', label: 'Código' }, { value: 'area', label: 'Área' }]} sortField={sortField} sortOrder={sortOrder} onSort={handleSort} />
              <div className="grid min-w-0 gap-3">
              {sortedMaterias.map(materia => <EntityMobileCard key={materia.id} nombre={materia.nombre} subtitulo={materia.codigo} detalles={[{ label: 'Área', value: materia.area }]} acciones={renderAcciones(materia)} />)}
              </div>
            </div> : <div className="rounded-xl border p-6 text-center text-muted-foreground">{resultadoVacio}</div>
          : <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                <th className="px-3 py-2 text-left font-semibold">
                  <button
                    onClick={() => handleSort("nombre")}
                    className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                  >
                    Nombre
                    {sortField === "nombre" &&
                      (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </button>
                </th>
                <th className="px-3 py-2 text-left font-semibold">
                  <button
                    onClick={() => handleSort("codigo")}
                    className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                  >
                    Código
                    {sortField === "codigo" &&
                      (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </button>
                </th>
                <th className="px-3 py-2 text-left font-semibold">
                  <button
                    onClick={() => handleSort("area")}
                    className="flex items-center gap-1 font-semibold hover:opacity-80 transition-opacity"
                  >
                    Área
                    {sortField === "area" &&
                      (sortOrder === "asc" ? <ChevronUp size={16} /> : <ChevronDown size={16} />)}
                  </button>
                </th>
                <th className="px-3 py-2 text-left font-semibold">
                    Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sortedMaterias.length > 0 ? (
                sortedMaterias.map((materia) => (
                  <tr
                    key={materia.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-3 py-1.5 font-medium text-foreground">{materia.nombre}</td>
                    <td className="px-3 py-1.5 text-foreground/80">{materia.codigo}</td>
                    <td className="px-3 py-1.5 text-foreground/80">{materia.area}</td>
                    <td className="px-3 py-1.5">
                      {renderAcciones(materia)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">
                    {resultadoVacio}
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
            itemLabel = "materias"
          />
        </div>
      </div>

      {(activeRole === 'SYSTEM_ADMIN' || activeRole === 'DIRECCION_ADMINISTRATIVA' || activeRole === 'SECRETARIA' || activeRole === 'ADMINISTRACION') && (
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-destructive flex items-center gap-2">
              <AlertCircle size={24} />
              Confirmar eliminación
            </DialogTitle>
            <DialogDescription className="text-base pt-2">
              ¿Estás seguro de que deseas eliminar la materia{" "}
              <span className="font-semibold text-foreground">&quot;{selectedMateria?.nombre}&quot;</span>?
            </DialogDescription>
          </DialogHeader>

          <div className="bg-destructive/10 border-2 border-destructive/20 rounded-lg p-4 my-4">
            <p className="text-sm text-foreground">
              Solo se puede eliminar una materia sin programas asociados ni referencias como correlativa.
              Los programas y su información histórica deben conservarse. Esta acción no se puede deshacer.
            </p>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={isSubmitting}
              className="border-2"
            >
              Cancelar
            </Button>
            <LoadingButton
              variant="destructive"
              onClick={handleDeleteConfirm}
              disabled={isSubmitting}
              className="bg-destructive"
              loading={isSubmitting}
              loadingText="Eliminando..."
            >
              Eliminar materia
            </LoadingButton>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      )}
    </div>
  )
}
