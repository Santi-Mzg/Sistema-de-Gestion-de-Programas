"use client"

import { EntityDetailSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioMateria } from "@/lib/invalidacion-consultas";

import { useFormValidation } from "@/hooks/use-form-validation"
import { useEntityForm, hasFormChanges } from "@/hooks/use-entity-form"
import { createMateriaSchema } from "@/lib/schemas/materia"

import type React from "react"

import { useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Save, User, Building2, AlertCircle, Book, BookOpenText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { MateriaResponseDTO, MateriaCreateDTO, UserResponseDTO, UserResponseReducedDTO, AreaResponseDTO } from "@/app/api/generated/model"
import { useGetMateria, useUpdateMateria, useUpdateDireccionAdministrativa, useListAreasDepartamento, getGetMateriaQueryKey, getListAreasDepartamentoQueryKey} from "@/app/api/generated/client"
import { useDept } from "@/context/dept-context"
import { useRole } from "@/context/role-context"
import { useHeader } from "@/context/header-context"
import { toast } from "@/hooks/use-toast"
import { formErrorMessage } from "@/lib/form-errors"
import { useQueryClient } from "@tanstack/react-query";

export default function EditMateriaPage() {
  const { activeRole } = useRole()
  const { activeDepartamento } = useDept()
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient(); 

  const havePermissions = !(activeRole !== 'SYSTEM_ADMIN' && activeRole !== 'DIRECCION_ADMINISTRATIVA' && activeRole !== 'SECRETARIA' && activeRole !== 'ADMINISTRACION')

  const materiaQuery = useGetMateria(Number(id),
    {
      query: {
        staleTime: 1000 * 60 * 5,
        queryKey: getGetMateriaQueryKey(Number(id))
      }
    });
  const materia: (MateriaResponseDTO & { areaId?: number }) | undefined = materiaQuery.data;
  
  const areasQuery = useListAreasDepartamento(activeDepartamento?.departamentoId ?? 0,
    {
      page: 0,
      size: 1000,
      search: undefined
    },
    {
      query: {
        enabled: !!activeDepartamento?.departamentoId,
        staleTime: 1000 * 60 * 5,
        queryKey: getListAreasDepartamentoQueryKey(activeDepartamento?.departamentoId,
          {
            page: 0,
            size: 1000,
            search: undefined
          },
        )
      },
    }
  );
  const areas: AreaResponseDTO[] | undefined = areasQuery.data?.content;
  
  const { setHeader } = useHeader()
  
  useEffect(() => {
    setHeader({
      title: `${materia?.nombre ?? ""}`,
      subtitle: " ",
      icon: BookOpenText,
    })
  }, [materia])

  const [formData, setFormData, initialFormData] = useEntityForm<MateriaCreateDTO>({
    nombre: materia?.nombre ?? "",
    codigo: materia?.codigo ?? "",
    areaId: materia?.areaId
  }, `${id}-${activeDepartamento?.departamentoId}`)
  const validation = useFormValidation(createMateriaSchema, formData)
  const hayCambios = hasFormChanges(createMateriaSchema, formData, initialFormData)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    validation.clearFieldError(name)
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }
  
  const { mutate: mutateDpto, isPending } = useUpdateMateria({
    mutation: {
          onSuccess: async () => {
            toast({
              title: "✓ Éxito",
              description: "Información actualizada exitosamente",
              variant: "success",
            })    

            await invalidarCambioMateria(queryClient, { departamentoId: activeDepartamento!.departamentoId!, materiaId: Number(id) });

            router.push('/materias'); 
          },
        onError: (error: unknown) => {
          if (validation.handleServerError(error)) return

          toast({
            title: "✗ Error",
            description: formErrorMessage(error, "Ocurrió un error inesperado", "summary"),
            variant: "destructive",
          })
        },
        }
      });
      
  const puedeGuardar = !!materia?.id && (havePermissions) && validation.valid && hayCambios && !isPending
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const data = validation.validateSubmit()
    if (!puedeGuardar || !materia?.id || !data) return
    mutateDpto({ id: materia.id, data })
  }
  
  
  
  if (!activeDepartamento || !activeDepartamento.departamentoId || !activeRole) {
    return(
      <EntityDetailSkeleton entity="materias" role={activeRole} label="Cargando datos de la materia..." />
    )
  }

  if (materiaQuery.isLoading) {
    return (
      <EntityDetailSkeleton entity="materias" role={activeRole} label="Cargando datos de la materia..." />
    )
  }

  if (materiaQuery.error) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="text-red-600" size={24} />
          <p className="text-red-700">Error al obtener la materia</p>
        </div>
      </div>
    )
  }

  if (!materia || !materia.id) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="text-yellow-600" size={24} />
          <p className="text-yellow-700">La materia solicitada no existe o no pudo ser cargada</p>
        </div>
      </div>
    )
  }

  if (areasQuery.isLoading) {
    return (
      <EntityDetailSkeleton entity="materias" role={activeRole} label="Cargando áreas disponibles..." />
    )
  }

  if (areasQuery.error) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="text-red-600" size={24} />
          <p className="text-red-700">Error al obtener las áreas</p>
        </div>
      </div>
    )
  }

  if (!areas || areas.length === 0) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="text-yellow-600" size={24} />
          <p className="text-yellow-700">No hay áreas registradas. El Director Administrativo debe crear áreas para poder crear materias.</p>
        </div>
      </div>
    )
  }


  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto p-8">
        <div className="grid grid-cols-1 gap-8">
          {/* Main Form - 2 columns */}
          <div>
            <Card className="border-2 border-border shadow-xl">
              <CardHeader className="bg-linear-to-r from-primary/5 to-accent/5 border-b-2 border-border">
                <CardTitle className="text-2xl text-primary flex items-center gap-2">
                  <Building2 size={24} />
                  Información general
                </CardTitle>
                <CardDescription className="text-base">Actualiza los datos básicos de la materia</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  <fieldset disabled={isPending} className="min-w-0 space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="nombre" className="text-sm font-semibold">
                      Nombre del materia *
                    </Label>
                    <Input
                      id="nombre"
                      name="nombre"
                      {...validation.fieldProps("nombre")}
                      value={formData.nombre}
                      onChange={handleChange}
                      placeholder="Ej: Análisis Matemático I"
                      required
                      className="border-2 border-border focus:border-primary"
                      readOnly={!havePermissions}
                    />
                    {validation.errors.nombre && <p id="nombre-error" role="alert" className="text-red-500 text-sm">{validation.errors.nombre}</p>}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="codigo" className="text-sm font-semibold">
                        Código
                      </Label>
                      <Input
                        id="codigo"
                        name="codigo"
                      {...validation.fieldProps("codigo")}
                        value={formData.codigo}
                        onChange={handleChange}
                        placeholder="Ej: 12345"
                        className="border-2 border-border focus:border-primary"
                        readOnly={!havePermissions}
                      required
                      />
                    {validation.errors.codigo && <p id="codigo-error" role="alert" className="text-red-500 text-sm">{validation.errors.codigo}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="areaId" className="text-sm font-semibold">
                        Area *
                      </Label>
                      {havePermissions ? 
                        <select
                          id="areaId"
                          {...validation.fieldProps("areaId")}
                          value={formData.areaId?.toString() ?? ""}
                          onChange={(e) => { validation.clearFieldError("areaId"); setFormData((prev) => ({
                            ...prev,
                            areaId: Number(e.target.value),
                          }))}}
                          className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                          required
                        >
                          <option value="">Seleccionar área...</option>
                          {areas.map((area) => (
                            <option key={area.id} value={area.id}>
                              {area.nombre}
                            </option>
                          ))}
                        </select>
                        :
                        <Input
                          id="materia"
                          type="text"
                          value={materia.area}
                          className="border-border focus:border-primary"
                          readOnly
                          />
                      }
                      {validation.errors.areaId && <p id="areaId-error" role="alert" className="text-red-500 text-sm">{validation.errors.areaId}</p>}
                    </div>
                  </div>


                  {havePermissions && 
                    <div className="flex gap-3 pt-4 border-t-2 border-border">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => router.back()}
                        disabled={isPending}
                        className="flex-1 border-2"
                      >
                        Cancelar
                      </Button>
                      <LoadingButton
                        type="submit"
                        disabled={!puedeGuardar}
                        className="flex-1 bg-primary hover:bg-primary/90"
                        loading={isPending}
                        loadingText="Guardando..."
                      >
                        <Save size={18} className="mr-2" />Guardar cambios
                      </LoadingButton>
                    </div>
                  }
                </fieldset>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
