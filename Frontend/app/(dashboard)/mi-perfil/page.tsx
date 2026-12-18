"use client"

import { EntityDetailSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { useEntityForm, hasFormChanges } from "@/hooks/use-entity-form"
import { userDetailsSchema } from "@/lib/schemas/user"
import type React from "react"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Save, User, AlertCircle, Check, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { UserCreateDTO, UsuarioDepartamentoDTO } from "@/app/api/generated/model"
import { useDept } from "@/context/dept-context"
import { getMeQueryKey, useUpdateUser } from "@/app/api/generated/client"
import { useHeader } from "@/context/header-context"
import { toast } from "@/hooks/use-toast"
import { useAuth } from "@/context/auth-context"
import { formErrorMessage } from "@/lib/form-errors"
import { useQueryClient } from "@tanstack/react-query"
import { passwordRequirements } from "@/lib/password-requirements"
import { useFormValidation } from "@/hooks/use-form-validation"

export default function MainUserPage() {
  const { activeDepartamento } = useDept()

  if (!activeDepartamento || !activeDepartamento.departamentoId) {
    return(
      <EntityDetailSkeleton entity="perfil" label="Cargando departamento..." />
    )
  }

  return <MainUserEditor key={activeDepartamento.departamentoId} activeDepartamento={activeDepartamento} />
}

function MainUserEditor({ activeDepartamento }: { activeDepartamento: UsuarioDepartamentoDTO }) {
  const { user } = useAuth()
  const router = useRouter()
  const queryClient = useQueryClient()

  const { setHeader } = useHeader()
  useEffect(() => {
    setHeader({
      title: `${user?.apellido} ${user?.nombre}  (${user?.legajo ?? ""})`,
      subtitle: " ",
      icon: User,
    })
  }, [user])
  
  const [checkNewPassword, setCheckNewPassword] = useState("")
  const [formData, setFormData, initialFormData] = useEntityForm<UserCreateDTO>({
        nombre: user?.nombre || "",
        apellido: user?.apellido || "",
        legajo: user?.legajo || "",
        email: activeDepartamento?.email || "",
        password: ""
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
          onSuccess: (updatedUser) => {
            queryClient.setQueryData(getMeQueryKey(), updatedUser)
            toast({
              title: "✓ Éxito",
              description: "Información actualizada exitosamente",
              variant: "success",
            })    

            router.push('/'); 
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

  const password = formData.password ?? ""
  const cambiaPassword = password.trim().length > 0
  const requisitosPassword = passwordRequirements.map(requirement => ({ ...requirement, met: requirement.test(password) }))
  const passwordValida = !cambiaPassword || requisitosPassword.every(requirement => requirement.met)
  const passwordsCoinciden = !cambiaPassword || password === checkNewPassword
  const hayCambiosDatos = hasFormChanges(userDetailsSchema, formData, initialFormData)
  const puedeGuardar = !!user?.id && validation.valid && (hayCambiosDatos || cambiaPassword)
    && passwordValida && passwordsCoinciden && !isPending

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const datosUsuario = validation.validateSubmit()
    if (!puedeGuardar || !user?.id || !datosUsuario) return
    mutate({
      deptId: activeDepartamento.departamentoId!,
      id: user.id,
      data: cambiaPassword ? { ...datosUsuario, password } : datosUsuario,
    })
  }



  if (!user || !user.id || !activeDepartamento) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="text-yellow-600" size={24} />
          <p className="text-yellow-700">No pudo cargarse la información del usuario</p>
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
                  Información de la cuenta departamental
                </CardTitle>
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
                        placeholder="Ej: ejemplo@correo.com"
                        className="border-2 border-border focus:border-primary"
                      />
                      {validation.errors.email && <p id="email-error" role="alert" className="text-red-500 text-sm">{validation.errors.email}</p>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="password" className="text-sm font-semibold">
                        Nueva contraseña
                      </Label>
                      <Input
                        id="password"
                        name="password"
                        type="password"
                        autoComplete="new-password"
                        value={formData.password}
                        onChange={handleChange}
                        aria-describedby="password-ayuda"
                        aria-invalid={cambiaPassword && !passwordValida}
                        className="border-2 border-border focus:border-primary"
                      />
                      <p id="password-ayuda" className="text-xs text-muted-foreground">
                        Deje este campo vacío para conservar su contraseña actual.
                      </p>
                      {cambiaPassword && <ul aria-label="Requisitos de la nueva contraseña" className="space-y-1 text-xs">
                        {requisitosPassword.map(requirement => <li key={requirement.label}
                          className={`flex items-center gap-2 ${requirement.met ? "text-green-600" : "text-muted-foreground"}`}>
                          {requirement.met ? <Check size={14} aria-hidden="true" /> : <X size={14} aria-hidden="true" />}
                          {requirement.label}
                        </li>)}
                      </ul>}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="checkNewPassword" className="text-sm font-semibold">
                        Confirmar contraseña
                      </Label>
                      <Input
                        id="checkNewPassword"
                        name="checkNewPassword"
                        type="password"
                        autoComplete="new-password"
                        value={checkNewPassword}
                        onChange={(e) => setCheckNewPassword(e.target.value)}
                        aria-invalid={cambiaPassword && !passwordsCoinciden}
                        aria-describedby={cambiaPassword && !passwordsCoinciden ? "password-confirmacion-ayuda" : undefined}
                        className="border-2 border-border focus:border-primary"
                      />
                      {cambiaPassword && !passwordsCoinciden && <p id="password-confirmacion-ayuda" role="status" className="text-xs text-destructive">
                        {checkNewPassword ? "Las contraseñas no coinciden." : "Confirme la nueva contraseña."}
                      </p>}
                    </div>
                  </div>

                  <div className="flex gap-3 pt-4 border-t-2 border-border">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => router.push('/')}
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
