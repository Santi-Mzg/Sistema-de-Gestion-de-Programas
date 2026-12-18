"use client"

import { getFormFieldErrors, formErrorMessage } from "@/lib/form-errors"

import { EntityCreateSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioArea } from "@/lib/invalidacion-consultas";

import { useEffect } from "react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useCreateArea } from "@/app/api/generated/client"
import { useDept } from "@/context/dept-context"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query"
import { useHeader } from "@/context/header-context"
import { Layers } from "lucide-react"
import { areaSchema, AreaFormData } from "@/lib/schemas/area"

export function AreaForm() {
  const { setHeader } = useHeader()
  const router = useRouter()
  const { activeDepartamento } = useDept()
  const { toast } = useToast()
  const queryClient = useQueryClient()

  const {
    register,
    control,
    setError,
    handleSubmit,
    formState: { errors },
    reset,
  } = useForm<AreaFormData>({
    mode: "onTouched",
    resolver: zodResolver(areaSchema),
    defaultValues: { nombre: "" },
  })

  useEffect(() => {
    setHeader({
      title: `Crear Área Departamental`,
      subtitle: "Formulario de creación de una nueva área dentro del departamento",
      icon: Layers,
    })
  }, [])

  const { mutate, isPending } = useCreateArea({
    mutation: {
      onSuccess: () => {
        toast({
          title: "✓ Éxito",
          description: "Área creada exitosamente",
          variant: "success",
        })
        reset()
        void invalidarCambioArea(queryClient, { departamentoId: activeDepartamento?.departamentoId });
        router.push('/areas')
      },
      onError: (error: unknown) => {
        const fields = getFormFieldErrors(error, Object.keys(areaSchema.shape));
        if (Object.keys(fields).length) {
          for (const field of Object.keys(fields)) setError(field as keyof typeof areaSchema.shape, { type: "server", message: fields[field] });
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
  const datosValidos = areaSchema.safeParse(values).success

  const onSubmit = (data: AreaFormData) => {
    if (isPending) return
    mutate({
      deptId: activeDepartamento!.departamentoId!,
      data: { nombre: data.nombre },
    })
  }

  if (!activeDepartamento || !activeDepartamento.departamentoId) {
    return (
      <EntityCreateSkeleton entity="areas" label="Cargando..." />
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <fieldset disabled={isPending} className="min-w-0 space-y-6">
      <div className="border-l-4 border-primary px-6 py-4 bg-primary/5 rounded-r-lg">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0">

          <div className="space-y-2">
            <Label htmlFor="nombre" className="text-sm font-semibold">
              Nombre del área *
            </Label>
            <Input
              id="nombre"
              {...register("nombre")}
              placeholder="Ej: Ciencias Básicas"
              className={`border-2 focus:border-primary ${errors.nombre ? "border-red-500" : "border-border"}`}
            aria-invalid={!!errors.nombre}
              aria-describedby={errors.nombre ? "nombre-error" : undefined}
            />
            {errors.nombre && <span id="nombre-error" role="alert" className="text-red-500 text-sm">{errors.nombre.message}</span>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="departamento" className="text-sm font-semibold">
              Departamento
            </Label>
            <Input
              id="departamento"
              name="departamento"
              value={activeDepartamento?.departamentoNombre}
              className="border-border focus:border-primary bg-background text-lg font-medium"
              disabled
              required
            />
          </div>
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
