"use client"

import { EntityDetailSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioUsuario } from "@/lib/invalidacion-consultas";

import { useEntityForm, hasFormChanges } from "@/hooks/use-entity-form"
import { userDetailsSchema } from "@/lib/schemas/user"
import type React from "react"

import { useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Save, User, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { UserResponseDTO, UserCreateDTO, UsuarioDepartamentoDTO } from "@/app/api/generated/model"
import { useAuth } from "@/context/auth-context"
import { useRole } from "@/context/role-context"
import { useDept } from "@/context/dept-context"
import { getGetUserByIdQueryKey, useGetUserById, useUpdateUser } from "@/app/api/generated/client"
import { useHeader } from "@/context/header-context"
import { toast } from "@/hooks/use-toast"
import { formErrorMessage } from "@/lib/form-errors"
import { useQueryClient } from "@tanstack/react-query";
import { useFormValidation } from "@/hooks/use-form-validation"

export default function EditUserPage() {
  const { activeDepartamento } = useDept()
  

  if (!activeDepartamento || !activeDepartamento.departamentoId) {
    return(
      <EntityDetailSkeleton entity="usuarios" label="Cargando departamento..." />
    )
  }


  return <EditUserEditor key={activeDepartamento.departamentoId} activeDepartamento={activeDepartamento} />
}

function EditUserEditor({ activeDepartamento }: { activeDepartamento: UsuarioDepartamentoDTO }) {
  const { user: actor } = useAuth()
  const { activeRole } = useRole()
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const router = useRouter()
  const userQuery = useGetUserById(Number(id),
    {
      query: {
        staleTime: 1000 * 60 * 5,
        queryKey: getGetUserByIdQueryKey(Number(id))
      }
    });
  const user: UserResponseDTO | undefined = userQuery.data;
  const userDpto: UsuarioDepartamentoDTO | undefined = user?.departamentos?.find(depto => depto.departamentoId === activeDepartamento?.departamentoId)
  
  const { setHeader } = useHeader()
  useEffect(() => {
    setHeader({
      title: `${user?.apellido} ${user?.nombre}  (${user?.legajo ?? ""})`,
      subtitle: " ",
      icon: User,
    })
  }, [user])
  
  const [formData, setFormData, initialFormData] = useEntityForm<UserCreateDTO>({
        nombre: user?.nombre || "",
        apellido: user?.apellido || "",
        legajo: user?.legajo || "",
        email: userDpto?.email || "",
  }, `${activeDepartamento.departamentoId}-${user?.id}`)


  const validation = useFormValidation(userDetailsSchema, {
    nombre: formData.nombre ?? "", apellido: formData.apellido ?? "",
    legajo: formData.legajo ?? "", email: formData.email ?? "",
  })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    validation.clearFieldError(name)
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  
    const { mutate, isPending } = useUpdateUser({
        mutation: {
          onSuccess: () => { 
            toast({
              title: "✓ Éxito",
              description: "Información actualizada exitosamente",
              variant: "success",
            })    

            void invalidarCambioUsuario(queryClient, { departamentoId: activeDepartamento?.departamentoId, usuarioId: Number(id) });

            router.push('/usuarios'); 
          },
        onError: (error: unknown) => {
          if (validation.handleServerError(error)) return

          toast({
            title: "✗ Error",
            description: formErrorMessage(error, "Ocurrió un error inesperado", "summary"),
            variant: "destructive",
          })
        },
    }});

  const puedeEditar = actor?.id === user?.id || ['SYSTEM_ADMIN', 'DIRECCION_ADMINISTRATIVA', 'SECRETARIA', 'ADMINISTRACION'].includes(activeRole ?? '')
  const hayCambios = hasFormChanges(userDetailsSchema, formData, initialFormData)
  const puedeGuardar = !!user?.id && !!userDpto && puedeEditar && validation.valid && hayCambios && !isPending

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const datosUsuario = validation.validateSubmit()
    if (!puedeGuardar || !user?.id || !datosUsuario) return
    mutate({
      deptId: activeDepartamento.departamentoId!,
      id: user.id,
      data: datosUsuario,
    })
  }


  if (userQuery.isLoading) {
    return (
      <EntityDetailSkeleton entity="usuarios" label="Cargando datos del usuario..." />
    )
  }

  if (userQuery.error) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="text-red-600" size={24} />
          <p className="text-red-700">Error al obtener el usuario</p>
        </div>
      </div>
    )
  }

  if (!user || !user.id || !userDpto) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="text-yellow-600" size={24} />
          <p className="text-yellow-700">El usuario solicitado no existe o no pudo ser cargado</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto p-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form - 2 columns */}
          <div className="lg:col-span-2">
            <Card className="border-2 border-border shadow-xl">
              <CardHeader className="bg-linear-to-r from-primary/5 to-accent/5 border-b-2 border-border">
                <CardTitle className="text-2xl text-primary flex items-center gap-2">
                  Información general
                </CardTitle>
                <CardDescription className="text-base">Actualiza los datos básicos del usuario</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  <fieldset disabled={isPending} className="min-w-0 space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="nombre" className="text-sm font-semibold">
                      Nombre *
                    </Label>
                    <Input
                      id="nombre"
                      name="nombre"
                      {...validation.fieldProps("nombre")}
                      value={formData.nombre}
                      onChange={handleChange}
                      readOnly={!puedeEditar}
                      placeholder="Ej: Gonzalo"
                      required
                      className="border-2 border-border focus:border-primary"
                    />
                    {validation.errors.nombre && <p id="nombre-error" role="alert" className="text-red-500 text-sm">{validation.errors.nombre}</p>}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="apellido" className="text-sm font-semibold">
                        Apellido *
                      </Label>
                      <Input
                        id="apellido"
                        name="apellido"
                        required
                        {...validation.fieldProps("apellido")}
                        value={formData.apellido}
                        onChange={handleChange}
                      readOnly={!puedeEditar}
                        placeholder="Ej: Gonzales"
                        className="border-2 border-border focus:border-primary"
                      />
                      {validation.errors.apellido && <p id="apellido-error" role="alert" className="text-red-500 text-sm">{validation.errors.apellido}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="legajo" className="text-sm font-semibold">
                        Legajo *
                      </Label>
                      <Input
                        id="legajo"
                        name="legajo"
                        required
                        inputMode="numeric"
                        {...validation.fieldProps("legajo")}
                        value={formData.legajo}
                        onChange={handleChange}
                      readOnly={!puedeEditar}
                        placeholder="Ej: 12345"
                        className="border-2 border-border focus:border-primary"
                      />
                      {validation.errors.legajo && <p id="legajo-error" role="alert" className="text-red-500 text-sm">{validation.errors.legajo}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="email" className="text-sm font-semibold">
                        Email departamental *
                      </Label>
                      <Input
                        id="email"
                        name="email"
                        required
                        {...validation.fieldProps("email")}
                        type="email"
                        value={formData.email}
                        onChange={handleChange}
                      readOnly={!puedeEditar}
                        placeholder="Ej: ejemplo@correo.com"
                        className="border-2 border-border focus:border-primary"
                      />
                      {validation.errors.email && <p id="email-error" role="alert" className="text-red-500 text-sm">{validation.errors.email}</p>}
                    </div>
                  </div>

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
