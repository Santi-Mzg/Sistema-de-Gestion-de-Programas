"use client"

import { EntityListSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioDepartamento } from "@/lib/invalidacion-consultas";

import { useState, useMemo, useEffect } from "react"
import { useMobileView } from "@/hooks/use-mobile-view"
import { EntityMobileCard } from "./entity-mobile-card"
import { Search, ChevronUp, ChevronDown, Filter, Edit2, Trash2, Eye, Plus, Building2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { DepartamentoResponseDTO, Rol } from "@/app/api/generated/model"
import { Button } from "../ui/button"
import { useDeleteDepartamento } from "@/app/api/generated/client"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useRole } from "@/context/role-context"
import { toast } from "@/hooks/use-toast"
import { useHeader } from "@/context/header-context"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query";

interface DepartamentosListProps {
  departamentos?: DepartamentoResponseDTO[]
}

export function DepartamentosList({ departamentos = [] }: DepartamentosListProps) {
  const { setHeader } = useHeader()
  const isMobile = useMobileView()
  const { activeRole } = useRole()
  const [searchTerm, setSearchTerm] = useState("")
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [selectedDepartamento, setSelectedDepartamento] = useState<DepartamentoResponseDTO | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const router = useRouter()
  const queryClient = useQueryClient();

  useEffect(() => {
    setHeader({
      title: `Departamentos universitarios`,
      subtitle: "Gestiona y consulta todos los departamentos del sistema",
      icon: Building2,
    })
  }, [])

  // Filter and sort data
  const filteredDepartamentos = useMemo(() => {
    const filtered = departamentos.filter((departamento) => {
      return (
        !searchTerm ||
        departamento.nombre?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    })

    return filtered
  }, [departamentos, searchTerm,])


    const sortedDpts = useMemo(() => {
      const sorted = filteredDepartamentos.sort((a, b) => {
        const aValue = a.nombre ?? ""
        const bValue = b.nombre ?? ""
  
        return aValue.localeCompare(bValue)
      })
  
      return sorted
    }, [filteredDepartamentos])
  


  const handleDeleteClick = (departamento: DepartamentoResponseDTO) => {
    setSelectedDepartamento(departamento)
    setDeleteDialogOpen(true)
  }


  const { mutate, isPending } = useDeleteDepartamento({
    mutation: {
        onSuccess: (_, variables) => {
          toast({
            title: "✓ Éxito",
            description: "Departamento eliminado exitosamente",
            variant: "success",
          })

          void invalidarCambioDepartamento(queryClient, { departamentoId: variables.id, eliminado: true });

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
    if (!selectedDepartamento?.id) return

    setIsSubmitting(true)
    try {

      mutate({ id: selectedDepartamento.id });

      setDeleteDialogOpen(false)
      setSelectedDepartamento(null)
    } catch (error) {
      console.error("Error deleting departamento:", error)
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!activeRole) {
    return(
      <EntityListSkeleton entity="departamentos" role={activeRole} label="Cargando datos de los departamentos..." />
    )
  }


  const renderAcciones = (departamento: DepartamentoResponseDTO) => <div className="flex flex-wrap items-center justify-end gap-2 md:justify-center">
    <Button
      size="sm"
      variant="outline"
      onClick={() => router.push(`/departamentos/${departamento.id}`)}
      className="h-11 md:h-8 border-2 hover:bg-primary hover:text-primary-foreground"
    >
      <Eye size={16} className="mr-1" />
      Ver
    </Button>
    {activeRole === Rol.SYSTEM_ADMIN && (
      <Button
        size="sm"
        variant="outline"
        aria-label={`Eliminar departamento ${departamento.nombre}`}
        onClick={() => handleDeleteClick(departamento)}
        className="h-11 md:h-8 border-2 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
      >
        <Trash2 size={16} />{isMobile && 'Eliminar'}
      </Button>
    )}
  </div>

  const resultadoVacio = <div className="flex flex-col items-center justify-center gap-3">
    <Search size={48} className="opacity-40" />
    <p className="text-lg font-medium">No se encontraron departamentos</p>
      {activeRole === Rol.SYSTEM_ADMIN && (
        <Link href="/departamentos/crear">
          <Button>Crear departamento</Button>
        </Link>
      )}
  </div>

  return (
    <div className="w-full bg-background">
      <div className="min-w-0 p-0 md:p-8 max-w-7xl mx-auto">
        {/* Search and Filters Section */}
        <div className="mb-8 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          {/* Search Bar */}
          <div className="relative w-full">
            <Search className="absolute left-4 top-1/2 transform -translate-y-1/2 text-muted-foreground" size={20} />
            <Input
              aria-label="Buscar departamentos"
              placeholder="Buscar..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-12 py-3 text-base border-2 border-border rounded-xl"
            />
          </div>
          {activeRole === Rol.SYSTEM_ADMIN && 
            <Button size="lg"
                    variant="outline"
                    onClick={() => router.push(`/departamentos/crear`)}
                    className="border-2 hover:bg-primary hover:text-primary-foreground">
              <Plus size={16} className="mr-1" />
              Crear departamento
            </Button>
          }
        </div>

        {/* Results Count */}
        <div className="mb-4 text-sm text-muted-foreground">
          Mostrando <span className="font-semibold text-foreground">{sortedDpts.length}</span> de{" "}
          <span className="font-semibold text-foreground">{departamentos.length}</span> departamento{departamentos.length === 1 ? "" : "s"}
        </div>

        {/* Table */}
        <div className={isMobile ? 'min-w-0' : 'min-w-0 overflow-hidden border rounded-xl shadow-sm'}>
          {isMobile ? sortedDpts.length > 0 ? <div className="min-w-0 space-y-3" role="region" aria-label="Departamentos">
              <div className="grid min-w-0 gap-3">
              {sortedDpts.map(departamento => <EntityMobileCard key={departamento.id} nombre={departamento.nombre} detalles={[
                { label: 'Dirección', value: departamento.direccion },
                { label: 'Teléfono', value: departamento.telefono },
                { label: 'Email', value: departamento.email },
                { label: 'Sitio web', value: departamento.sitioWeb ? <a href={departamento.sitioWeb} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">{departamento.sitioWeb}</a> : '-' },
              ]} acciones={renderAcciones(departamento)} />)}
              </div>
            </div> : <div className="rounded-xl border p-6 text-center text-muted-foreground">{resultadoVacio}</div>
          : <div className="overflow-x-auto">
          <table className="w-full table-fixed border-collapse">
            <thead className="bg-primary text-primary-foreground">
              <tr>
                <th className="px-3 py-2 font-semibold text-left">
                    Nombre
                </th>
                <th className="px-3 py-2 font-semibold text-left">
                    Dirección
                </th>
                <th className="px-3 py-2 font-semibold text-left">
                    Teléfono
                </th>
                <th className="px-3 py-2 font-semibold text-left">
                    Email
                </th>
                <th className="px-3 py-2 font-semibold text-left">
                    Sitio web
                </th>
                <th className="px-3 py-2 font-semibold text-left w-40">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {sortedDpts.length > 0 ? (
                sortedDpts.map((departamento) => (
                  <tr
                    key={departamento.id}
                    className="hover:bg-muted/30 transition-colors"
                  >
                    <td className="px-3 py-1.5 font-medium text-foreground wrap-break-word">{departamento.nombre}</td>
                    <td className="px-3 py-1.5 text-foreground/80 wrap-break-word">{departamento.direccion}</td>
                    <td className="px-3 py-1.5 text-foreground/80">{departamento.telefono}</td>
                    <td className="px-3 py-1.5 text-foreground/80 wrap-break-word">{departamento.email}</td>
                    <td className="px-3 py-1.5 text-foreground/80 break-all">
                      {departamento.sitioWeb ? (
                        <a
                          href={departamento.sitioWeb}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-primary hover:underline"
                        >
                          {departamento.sitioWeb}
                        </a>
                      ) : (
                        "-"
                      )}
                    </td>

                    <td className="px-3 py-1.5">
                      {renderAcciones(departamento)}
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
        </div>
      </div>

      {activeRole === 'SYSTEM_ADMIN' && (
        <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-destructive flex items-center gap-2">
                <Trash2 size={24} />
                Confirmar eliminación
              </DialogTitle>
              <DialogDescription className="text-base pt-2">
                ¿Estás seguro de que deseas eliminar el departamento{" "}
                <span className="font-semibold text-foreground">&quot;{selectedDepartamento?.nombre}&quot;</span>?
              </DialogDescription>
            </DialogHeader>

            <div className="bg-destructive/10 border-2 border-destructive/20 rounded-lg p-4 my-4">
              <p className="text-sm text-foreground">
                Solo se puede eliminar un departamento sin áreas, materias, carreras ni usuarios vinculados.
                Los vínculos de usuarios dados de baja también deben conservarse. Esta acción no se puede deshacer.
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
                Eliminar departamento
              </LoadingButton>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}
