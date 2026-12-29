"use client"

import { getFormFieldErrors, formErrorMessage } from "@/lib/form-errors"

import { EntityCreateSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioCarrera } from "@/lib/invalidacion-consultas";

import { useEffect } from "react"

import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { CreateCarreraFormData, CreateCarreraFormInput, createCarreraSchema } from "@/lib/schemas/carrera"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { useDept } from "@/context/dept-context"
import { useCreateCarrera } from "@/app/api/generated/client"
import { toast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query";
import { useHeader } from "@/context/header-context"
import { GraduationCap } from "lucide-react"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"

export function CarreraForm() {
  const router = useRouter();
  const { activeDepartamento } = useDept()
  const queryClient = useQueryClient();
  const currentYear = new Date().getFullYear()
  const years = Array.from(
    { length: currentYear - 2000 + 1 },
    (_, i) => currentYear - i
  )

  const { setHeader } = useHeader()

  useEffect(() => {
    setHeader({
      title: `Crear carrera`,
      subtitle: "Formulario de creación de una nueva carrera dentro del departamento",
      icon: GraduationCap,
    })
  }, [])

  const {
    register,
    control,
    setError,
    handleSubmit,
    formState: { errors },
    reset,
    setValue
  } = useForm<CreateCarreraFormInput, unknown, CreateCarreraFormData>({
    mode: "onTouched",
    defaultValues: { nombre: "", duracion: "", planAnio: "", planVersion: 1 },
    resolver: zodResolver(createCarreraSchema)
  })

  const { mutate, isPending } = useCreateCarrera({
      mutation: {
        onSuccess: () => {
          toast({
            title: "✓ Éxito",
            description: "Carrera creada exitosamente",
            variant: "success",
          })

          reset()

          void invalidarCambioCarrera(queryClient, { departamentoId: activeDepartamento?.departamentoId });

          router.push('/carreras');
        },
        onError: (error: unknown) => {
        const fields = getFormFieldErrors(error, Object.keys(createCarreraSchema.shape));
        if (Object.keys(fields).length) {
          for (const field of Object.keys(fields)) setError(field as keyof typeof createCarreraSchema.shape, { type: "server", message: fields[field] });
          return;
        }

          toast({
            title: "✗ Error",
            description: formErrorMessage(error, "Ocurrió un error inesperado", "summary"),
            variant: "destructive",
          })
        },
      }
  });


  const values = useWatch({ control })
  const datosValidos = createCarreraSchema.safeParse(values).success

  const onSubmit = (formData: CreateCarreraFormData) => {
    if (isPending) return
    mutate({
      deptId: activeDepartamento!.departamentoId!,
      data: formData
    });
  }


  if (!activeDepartamento || !activeDepartamento.departamentoId) {
    return(
      <EntityCreateSkeleton entity="carreras" label="Cargando..." />
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <fieldset disabled={isPending} className="min-w-0 space-y-6">
      <div className="border-l-4 border-primary px-6 py-4 bg-primary/5 rounded-r-lg space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0">
          <div className="space-y-2">
            <Label htmlFor="nombre" className="text-sm font-semibold">
              Nombre de la carrera *
            </Label>
            <Input
              id="nombre"
              {...register("nombre")}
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

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 [&>*]:min-w-0">
          <div className="space-y-2">
            <Label htmlFor="planAnio" className="text-sm font-semibold">
              Plan *
            </Label>
            <Select
              onValueChange={(value) =>
                setValue("planAnio", value, {
                  shouldValidate: true,
                  shouldDirty: true,
                })
              }
            >
              <SelectTrigger id="planAnio" aria-invalid={!!errors.planAnio} aria-describedby={errors.planAnio ? "planAnio-error" : undefined} className={`border-2 focus:border-primary ${errors.planAnio ? "border-red-500" : "border-border"}`}>
                <SelectValue placeholder="Seleccionar año" />
              </SelectTrigger>
              <SelectContent>
                {years.map((year) => (
                  <SelectItem key={year} value={year.toString()}>
                    {year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.planAnio && <span id="planAnio-error" role="alert" className="text-red-500 text-sm">{errors.planAnio.message}</span>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="planVersion" className="text-sm font-semibold">
              Versión *
            </Label>
            <Input
              id="planVersion"
              type="number"
              placeholder="Ej: 1"
              min="1"
              {...register("planVersion", { valueAsNumber: true })}
              className={`border-2 focus:border-primary ${errors.planVersion ? "border-red-500" : "border-border"}`}
            aria-invalid={!!errors.planVersion}
              aria-describedby={errors.planVersion ? "planVersion-error" : undefined}
            />
            {errors.planVersion && <span id="planVersion-error" role="alert" className="text-red-500 text-sm">{errors.planVersion.message}</span>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="duracion" className="text-sm font-semibold">
              Duración (cuatrimestres) *
            </Label>
            <Input
              id="duracion"
              placeholder="Ej: 10"
              {...register("duracion")}
              className={`border-2 focus:border-primary ${errors.duracion ? "border-red-500" : "border-border"}`}
            aria-invalid={!!errors.duracion}
              aria-describedby={errors.duracion ? "duracion-error" : undefined}
            />
            {errors.duracion && <span id="duracion-error" role="alert" className="text-red-500 text-sm">{errors.duracion.message}</span>}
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
