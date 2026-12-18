"use client"

import { getFormFieldErrors, formErrorMessage } from "@/lib/form-errors"

import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioDepartamento } from "@/lib/invalidacion-consultas";

import { useEffect } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useCreateDepartamento } from "@/app/api/generated/client"
import { toast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { useHeader } from "@/context/header-context"
import { Building2 } from "lucide-react"
import { departamentoSchema, DepartamentoFormData, DepartamentoFormInput } from "@/lib/schemas/departamento"

export function DepartamentoForm() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { setHeader } = useHeader()

  const {
    register,
    control,
    setError,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<DepartamentoFormInput, unknown, DepartamentoFormData>({
    mode: "onTouched",
    resolver: zodResolver(departamentoSchema),
    defaultValues: {
      nombre: "",
      email: "",
      direccion: "",
      telefono: "",
      sitioWeb: "",
    },
  })

  useEffect(() => {
    setHeader({
      title: `Crear departamento`,
      subtitle: "Formulario de creación de un nuevo departamento",
      icon: Building2,
    })
  }, [])

  const { mutate, isPending } = useCreateDepartamento({
    mutation: {
      onSuccess: () => {
        toast({
          title: "✓ Éxito",
          description: "Departamento creado exitosamente",
          variant: "success",
        })

        reset()

        void invalidarCambioDepartamento(queryClient);

        router.push('/departamentos')
      },
      onError: (error: unknown) => {
        const fields = getFormFieldErrors(error, Object.keys(departamentoSchema.shape));
        if (Object.keys(fields).length) {
          for (const field of Object.keys(fields)) setError(field as keyof typeof departamentoSchema.shape, { type: "server", message: fields[field] });
          return;
        }
        toast({
          title: "✗ Error",
          description: formErrorMessage(error, "Ocurrió un error inesperado", "summary"),
          variant: "destructive",
        })
      },
    }
  })

  const values = useWatch({ control })
  const datosValidos = departamentoSchema.safeParse(values).success

  const onSubmit = (data: DepartamentoFormData) => {
    if (isPending) return
    mutate({ data })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <fieldset disabled={isPending} className="min-w-0 space-y-6">
      <div className="border-l-4 border-primary px-6 py-4 bg-primary/5 rounded-r-lg space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0">
          <div className="space-y-2">
            <Label htmlFor="nombre" className="text-sm font-semibold">
              Nombre del departamento *
            </Label>
            <Input
              id="nombre"
              {...register("nombre")}
              placeholder="Ej: Departamento de Ingeniería"
              className={`border-2 focus:border-primary ${errors.nombre ? "border-red-500" : "border-border"}`}
            aria-invalid={!!errors.nombre}
              aria-describedby={errors.nombre ? "nombre-error" : undefined}
            />
            {errors.nombre && <span id="nombre-error" role="alert" className="text-red-500 text-sm">{errors.nombre.message}</span>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-semibold">
              Email *
            </Label>
            <Input
              id="email"
              type="email"
              {...register("email")}
              placeholder="contacto@departamento.edu"
              className={`border-2 focus:border-primary ${errors.email ? "border-red-500" : "border-border"}`}
            aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
            />
            {errors.email && <span id="email-error" role="alert" className="text-red-500 text-sm">{errors.email.message}</span>}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="direccion" className="text-sm font-semibold">
            Dirección
          </Label>
          <Input
            id="direccion"
            {...register("direccion")}
            placeholder="Dirección física del departamento"
            className={`border-2 focus:border-primary ${errors.direccion ? "border-red-500" : "border-border"}`}
          aria-invalid={!!errors.direccion}
              aria-describedby={errors.direccion ? "direccion-error" : undefined}
            />
          {errors.direccion && <span id="direccion-error" role="alert" className="text-red-500 text-sm">{errors.direccion.message}</span>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="telefono" className="text-sm font-semibold">
            Teléfono
          </Label>
          <Input
            id="telefono"
            {...register("telefono")}
            placeholder="Teléfono del departamento"
            className={`border-2 focus:border-primary ${errors.telefono ? "border-red-500" : "border-border"}`}
          aria-invalid={!!errors.telefono}
              aria-describedby={errors.telefono ? "telefono-error" : undefined}
            />
          {errors.telefono && <span id="telefono-error" role="alert" className="text-red-500 text-sm">{errors.telefono.message}</span>}
        </div>

        <div className="space-y-2">
          <Label htmlFor="sitioWeb" className="text-sm font-semibold">
            Sitio web
          </Label>
          <Input
            id="sitioWeb"
            {...register("sitioWeb")}
            placeholder="https://departamento.uns.edu.ar"
            className={`border-2 focus:border-primary ${errors.sitioWeb ? "border-red-500" : "border-border"}`}
          aria-invalid={!!errors.sitioWeb}
              aria-describedby={errors.sitioWeb ? "sitioWeb-error" : undefined}
            />
          {errors.sitioWeb && <span id="sitioWeb-error" role="alert" className="text-red-500 text-sm">{errors.sitioWeb.message}</span>}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-4">
          <LoadingButton
            type="submit"
            disabled={isPending || !datosValidos || Object.keys(errors).length > 0}
            className="flex-1 bg-primary hover:bg-primary/90"
            loading={isPending}
            loadingText="Creando..."
          >
            Crear
          </LoadingButton>
        </div>
      </div>
    </fieldset>
    </form>
  )
}
