"use client"

import { EntityDetailSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarEdicionDepartamento } from "@/lib/invalidacion-consultas";

import { useFormValidation } from "@/hooks/use-form-validation"
import { useEntityForm, hasFormChanges } from "@/hooks/use-entity-form"
import { departamentoSchema } from "@/lib/schemas/departamento"

import type React from "react"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { ArrowLeft, Save, User, Building2, AlertCircle } from "lucide-react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
// import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import type { DepartamentoResponseDTO, DepartamentoCreateDTO, UserResponseDTO, UserResponseReducedDTO } from "@/app/api/generated/model"
import { getGetDepartamentoQueryKey, getListUsersDepartamentoQueryKey, useGetDepartamento, useListUsersDepartamento, useUpdateDepartamento, useUpdateDireccionAdministrativa, useUpdateSecretaria } from "@/app/api/generated/client"
import { UserSelectorDialog } from "@/components/modals/user-selector-dialog"
import { useRole } from "@/context/role-context"
import { toast } from "@/hooks/use-toast"
import { useHeader } from "@/context/header-context"
import { formErrorMessage } from "@/lib/form-errors"
import { useQueryClient } from "@tanstack/react-query";

export default function EditDepartamentoPage() {
  const { activeRole } = useRole()
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient(); 

  const departamentoQuery = useGetDepartamento(Number(id),
      {
        query: {
          staleTime: 1000 * 60 * 5,
          queryKey: getGetDepartamentoQueryKey(Number(id))
        }
      });
  const departamento: DepartamentoResponseDTO | undefined = departamentoQuery.data;
  const direccionAdministrativa = departamento?.direccionAdministrativa
  const secretaria = departamento?.secretaria

  const { setHeader } = useHeader()
  
  useEffect(() => {
    setHeader({
      title: `Departamento de ${departamento?.nombre ?? ""}`,
      subtitle: " ",
      icon: Building2,
    })
  }, [departamento])

  const [isLoading, setIsLoading] = useState(false)
  const [directorDialogOpen, setDirectorDialogOpen] = useState(false)
  const [secretariaDialogOpen, setSecretariaDialogOpen] = useState(false)
  const [formData, setFormData, initialFormData] = useEntityForm<DepartamentoCreateDTO>({
    nombre: departamento?.nombre ?? "",
    direccion: departamento?.direccion ?? "",
    telefono: departamento?.telefono ?? "",
    email: departamento?.email ?? "",
    sitioWeb: departamento?.sitioWeb ?? ""
  }, `${id}-${activeRole}`)
  const validation = useFormValidation(departamentoSchema, formData)
  const hayCambios = hasFormChanges(departamentoSchema, formData, initialFormData)

  const usuariosQuery = useListUsersDepartamento(Number(id),
    {
      page: 0,
      size: 1000,
      search: undefined
    },
    {
    query: {
      enabled: (activeRole === 'SYSTEM_ADMIN' || activeRole === 'DIRECCION_ADMINISTRATIVA'),
      staleTime: 1000 * 60 * 5,
      queryKey: getListUsersDepartamentoQueryKey(Number(id),
        {
          page: 0,
          size: 1000,
          search: undefined
        },
      )
    },
  })

  const usuarios: UserResponseDTO[] | undefined = usuariosQuery.data?.content;



  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    validation.clearFieldError(name)
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }
  
  const { mutate: mutateDpto, isPending: isPendingDpto } = useUpdateDepartamento({
      mutation: {
          onSuccess: async () => {
            toast({
              title: "✓ Éxito",
              description: "Información actualizada exitosamente",
              variant: "success",
            })    

            await invalidarEdicionDepartamento(queryClient, Number(id));

            router.push('/departamentos'); 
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

  const puedeGuardar = !!departamento?.id && (activeRole === 'SYSTEM_ADMIN') && validation.valid && hayCambios && !isPendingDpto
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const data = validation.validateSubmit()
    if (!puedeGuardar || !departamento?.id || !data) return
    mutateDpto({ id: departamento.id, data })
  }

  const { mutateAsync: mutateDireccion, isPending: isPendingDireccion } = useUpdateDireccionAdministrativa({
      mutation: {
          onSuccess: async () => {
            toast({
              title: "✓ Éxito",
              description: `Dirección Administrativa actualizada exitosamente`,
              variant: "success",
            })

            await invalidarEdicionDepartamento(queryClient, Number(id));
          },
          onError: (error: Error) => {
            toast({
              title: "✗ Error",
              description: formErrorMessage(error),
              variant: "destructive",
            }) 
          }
      }
  });

  const handleDirectorChange = async (newDirector: UserResponseReducedDTO) => {
    if (!departamento?.id || !newDirector?.id) return

    setIsLoading(true)

    try {
      await mutateDireccion({
        id: departamento.id, 
        data: { 
            usuarioId: newDirector.id 
        }
      });

    } catch (error) {
      console.error("Error updating director:", error)
      throw error
    } finally {
      setIsLoading(false)
    }
  }

  const { mutateAsync: mutateSecretaria, isPending: isPendingSecretaria } = useUpdateSecretaria({
      mutation: {
          onSuccess: async () => {
            toast({
              title: "✓ Éxito",
              description: `Secretaría Académica actualizada exitosamente`,
              variant: "success",
            })

            await invalidarEdicionDepartamento(queryClient, Number(id));
          },
          onError: (error: Error) => {
            toast({
              title: "✗ Error",
              description: formErrorMessage(error),
              variant: "destructive",
            }) 
          }
      }
  });


  const handleSecretariaChange = async (newSecretaria: UserResponseReducedDTO) => {
    if (!departamento?.id || !newSecretaria?.id) return

    setIsLoading(true)

    try {
      await mutateSecretaria({
        id: departamento.id, 
        data: { 
            usuarioId: newSecretaria.id 
        }
      });
    } catch (error) {
      console.error("Error updating director:", error)
      throw error
    } finally {
      setIsLoading(false)
    }
  }

    if (!activeRole) {
    return(
      <EntityDetailSkeleton entity="departamentos" role={activeRole} label="Cargando datos del departamento..." />
    )
  }

  if (departamentoQuery.isLoading) {
    return (
      <EntityDetailSkeleton entity="departamentos" role={activeRole} label="Cargando datos del departamento..." />
    )
  }

  if (departamentoQuery.error) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="text-red-600" size={24} />
          <p className="text-red-700">Error al obtener el departamento</p>
        </div>
      </div>
    )
  }

  if (!departamento || !departamento.id) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="text-yellow-600" size={24} />
          <p className="text-yellow-700">El departamento solicitado no existe o no pudo ser cargado</p>
        </div>
      </div>
    )
  }


  return (
    <div>
      <div className="max-w-6xl mx-auto p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form - 2 columns */}
          <div className="lg:col-span-2">
            <Card className="border-2 border-border shadow-xl">
              <CardHeader className="bg-linear-to-r from-primary/5 to-accent/5 border-b-2 border-border">
                <CardTitle className="text-2xl text-primary flex items-center gap-2">
                  Información general
                </CardTitle>
                <CardDescription className="text-base">Datos del departamento</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  <fieldset disabled={isPendingDpto} className="min-w-0 space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="nombre" className="text-sm font-semibold">
                      Nombre del departamento *
                    </Label>
                    <Input
                      id="nombre"
                      name="nombre"
                      {...validation.fieldProps("nombre")}
                      value={formData.nombre}
                      onChange={handleChange}
                      placeholder="Ej: Departamento de Agronomía"
                      required
                      className="border-2 border-border focus:border-primary"
                      readOnly={activeRole !== 'SYSTEM_ADMIN'}
                    />
                    {validation.errors.nombre && <p id="nombre-error" role="alert" className="text-red-500 text-sm">{validation.errors.nombre}</p>}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="telefono" className="text-sm font-semibold">
                        Teléfono
                      </Label>
                      <Input
                        id="telefono"
                        name="telefono"
                      {...validation.fieldProps("telefono")}
                        value={formData.telefono}
                        onChange={handleChange}
                        placeholder="Ej: (0291) 459-5101"
                        className="border-2 border-border focus:border-primary"
                        readOnly={activeRole !== 'SYSTEM_ADMIN'}
                      />
                    {validation.errors.telefono && <p id="telefono-error" role="alert" className="text-red-500 text-sm">{validation.errors.telefono}</p>}
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="email" className="text-sm font-semibold">
                        Email
                      </Label>
                      <Input
                        id="email"
                        name="email"
                      {...validation.fieldProps("email")}
                        type="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="Ej: agronomia@uns.edu.ar"
                        className="border-2 border-border focus:border-primary"
                        readOnly={activeRole !== 'SYSTEM_ADMIN'}
                      required
                      />
                    {validation.errors.email && <p id="email-error" role="alert" className="text-red-500 text-sm">{validation.errors.email}</p>}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="direccion" className="text-sm font-semibold">
                      Dirección
                    </Label>
                    <Input
                      id="direccion"
                      name="direccion"
                      {...validation.fieldProps("direccion")}
                      value={formData.direccion}
                      onChange={handleChange}
                      placeholder="Ej: San Andrés 800"
                      className="border-2 border-border focus:border-primary"
                      readOnly={activeRole !== 'SYSTEM_ADMIN'}
                    />
                    {validation.errors.direccion && <p id="direccion-error" role="alert" className="text-red-500 text-sm">{validation.errors.direccion}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="sitioWeb" className="text-sm font-semibold">
                      Sitio web
                    </Label>
                    <Input
                      id="sitioWeb"
                      name="sitioWeb"
                      {...validation.fieldProps("sitioWeb")}
                      type="url"
                      value={formData.sitioWeb}
                      onChange={handleChange}
                      placeholder="Ej: https://www.uns.edu.ar/agronomia"
                      className="border-2 border-border focus:border-primary"
                      readOnly={activeRole !== 'SYSTEM_ADMIN'}
                    />
                    {validation.errors.sitioWeb && <p id="sitioWeb-error" role="alert" className="text-red-500 text-sm">{validation.errors.sitioWeb}</p>}
                  </div>
                  {activeRole === 'SYSTEM_ADMIN' && (
                    <div className="flex gap-3 pt-4 border-t-2 border-border">
                      <LoadingButton
                        type="submit"
                        disabled={!puedeGuardar}
                        className="flex-1 bg-primary hover:bg-primary/90"
                        loading={isPendingDpto}
                        loadingText="Guardando..."
                      >
                        <Save size={18} className="mr-2" />Guardar cambios
                      </LoadingButton>
                    </div>
                  )}
                </fieldset>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Director Card - 1 column */}
          <div className="lg:col-span-1">
            <Card className="border-2 border-primary/30 shadow-xl top-8 mb-4">
              <CardHeader className="bg-linear-to-br from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-xl text-primary flex items-center gap-2">
                  <User size={22} />
                  Dirección administrativa
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {direccionAdministrativa ? (
                  <div className="space-y-6">
                    {/* Current Director Display */}
                    <div className="bg-linear-to-br from-muted/50 to-muted/30 rounded-xl p-5 border-2 border-border">
                      <p className="text-xs font-semibold text-muted-foreground tracking-wide mb-3">
                        Dirección actual
                      </p>
                      <div className="flex flex-col items-center text-center gap-3">
                        <div>
                          <p className="font-bold text-lg text-foreground">
                            {direccionAdministrativa.apellido} {direccionAdministrativa.nombre}
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Legajo: {direccionAdministrativa.legajo}
                          </p>
                        </div>
                      </div>
                    </div>

                    {activeRole === 'SYSTEM_ADMIN' && (

                      <LoadingButton
                        onClick={() => setDirectorDialogOpen(true)}
                        className="w-full bg-primary hover:bg-primary/90 py-6 text-base font-semibold"
                        disabled={isPendingDireccion}
                        loading={isPendingDireccion}
                        loadingText="Asignando..."
                      >
                        <User size={18} className="mr-2" />Cambiar dirección
                      </LoadingButton>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-muted/30 rounded-xl p-6 text-center border-2 border-dashed border-border">
                      <User size={48} className="mx-auto text-muted-foreground mb-3 opacity-50" />
                      <p className="text-sm text-muted-foreground">No hay dirección asignada</p>
                    </div>
                    {activeRole === 'SYSTEM_ADMIN' && (
                      <LoadingButton
                        onClick={() => setDirectorDialogOpen(true)}
                        className="w-full bg-primary hover:bg-primary/90 py-6 text-base font-semibold"
                        disabled={isPendingDireccion}
                        loading={isPendingDireccion}
                        loadingText="Asignando..."
                      >
                        <User size={18} className="mr-2" />Asignar dirección
                      </LoadingButton>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>


            <Card className="border-2 border-primary/30 shadow-xl top-8">
              <CardHeader className="bg-linear-to-br from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-xl text-primary flex items-center gap-2">
                  <User size={22} />
                  Secretaría académica
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {secretaria ? (
                  <div className="space-y-6">
                    {/* Current Director Display */}
                    <div className="bg-linear-to-br from-muted/50 to-muted/30 rounded-xl p-5 border-2 border-border">
                      <p className="text-xs font-semibold text-muted-foreground tracking-wide mb-3">
                        Secretaría actual
                      </p>
                      <div className="flex flex-col items-center text-center gap-3">
                        {/* <Avatar className="h-20 w-20 border-4 border-primary shadow-lg">
                          <AvatarFallback className="bg-primary text-primary-foreground text-2xl font-bold">
                            {getInitials(departamento?.directorAdministrativo)}
                          </AvatarFallback>
                        </Avatar> */}
                        <div>
                          <p className="font-bold text-lg text-foreground">
                            {secretaria.apellido} {secretaria.nombre}
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Legajo: {secretaria.legajo}
                          </p>
                        </div>
                      </div>
                    </div>

                    {(activeRole === 'DIRECCION_ADMINISTRATIVA' || activeRole === 'SYSTEM_ADMIN') && (
                      <LoadingButton
                        onClick={() => setSecretariaDialogOpen(true)}
                        className="w-full bg-primary hover:bg-primary/90 py-6 text-base font-semibold"
                        disabled={isPendingSecretaria}
                        loading={isPendingSecretaria}
                        loadingText="Asignando..."
                      >
                        <User size={18} className="mr-2" />Cambiar secretaría
                      </LoadingButton>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-muted/30 rounded-xl p-6 text-center border-2 border-dashed border-border">
                      <User size={48} className="mx-auto text-muted-foreground mb-3 opacity-50" />
                      <p className="text-sm text-muted-foreground">No hay secretaría asignado</p>
                    </div>
                    {(activeRole === 'DIRECCION_ADMINISTRATIVA' || activeRole === 'SYSTEM_ADMIN') && (
                      <LoadingButton
                        onClick={() => setSecretariaDialogOpen(true)}
                        className="w-full bg-primary hover:bg-primary/90 py-6 text-base font-semibold"
                        disabled={isPendingSecretaria}
                        loading={isPendingSecretaria}
                        loadingText="Asignando..."
                      >
                        <User size={18} className="mr-2" />Asignar secretaría
                      </LoadingButton>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>


      {/* Director Selection Modal */}
      { activeRole === 'SYSTEM_ADMIN' && (
        <UserSelectorDialog
          open={directorDialogOpen}
          onOpenChange={setDirectorDialogOpen}
          onConfirm={handleDirectorChange}
          currentUser={departamento?.direccionAdministrativa}
          availableUsers={usuarios}
          title="Seleccionar dirección administrativa"
          description="Elige un usuario para asignar como Dirección Administrativa"
          roleLabel="Dirección actual"
          confirmLabel="Asignar dirección"
          isLoading={isLoading || usuariosQuery.isLoading}
        />
      )}

      {/* Secretaria Selection Modal */}
      {(activeRole === 'DIRECCION_ADMINISTRATIVA' || activeRole === 'SYSTEM_ADMIN') && (
        <UserSelectorDialog
          open={secretariaDialogOpen}
          onOpenChange={setSecretariaDialogOpen}
          onConfirm={handleSecretariaChange}
          currentUser={departamento?.secretaria}
          availableUsers={usuarios}
          title="Seleccionar secretaría académica"
          description="Elige un usuario para asignar como Secretaría Académica"
          roleLabel="Secretaría actual"
          confirmLabel="Asignar secretaría"
          isLoading={isLoading || usuariosQuery.isLoading}
        />
      )}
    </div>
  )
}
