"use client"

import { getFormFieldErrors, formErrorMessage } from "@/lib/form-errors"

import { EntityCreateSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioMateria } from "@/lib/invalidacion-consultas";

import type React from "react"

import { act, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { AreaResponseDTO, MateriaCreateDTO } from "@/app/api/generated/model"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select"
import { getListAreasDepartamentoQueryKey, getListMateriasCarreraPlanQueryKey, useCreateMateria, useListAreasDepartamento } from "@/app/api/generated/client"
import { useDept } from "@/context/dept-context"
import { AlertCircle, BookOpenText } from "lucide-react"
import { toast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useRole } from "@/context/role-context"
import { useQueryClient } from "@tanstack/react-query";
import { useHeader } from "@/context/header-context"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { CreateMateriaFormData, createMateriaSchema } from "@/lib/schemas/materia"

export function MateriaForm() {
  const router = useRouter();
  const { activeRole } = useRole()
  const { activeDepartamento } = useDept()
  const queryClient = useQueryClient();

  const { setHeader } = useHeader()

  useEffect(() => {
    setHeader({
      title: `Crear materia`,
      subtitle: "Formulario de creación de una nueva materia dentro del departamento",
      icon: BookOpenText,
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
  } = useForm<CreateMateriaFormData>({
    mode: "onTouched",
    defaultValues: { nombre: "", codigo: "" },
    resolver: zodResolver(createMateriaSchema)
  })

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
      }
    });

  const areas: AreaResponseDTO[] | undefined = areasQuery.data?.content;

  const { mutate, isPending } = useCreateMateria({
      mutation: {
        onSuccess: async () => {
          toast({
            title: "✓ Éxito",
            description: "Materia creada exitosamente",
            variant: "success",
          })

          reset()

          await invalidarCambioMateria(queryClient, { departamentoId: activeDepartamento!.departamentoId! });

          router.push('/materias');

        },
        onError: (error: unknown) => {
        const fields = getFormFieldErrors(error, Object.keys(createMateriaSchema.shape));
        if (Object.keys(fields).length) {
          for (const field of Object.keys(fields)) setError(field as keyof typeof createMateriaSchema.shape, { type: "server", message: fields[field] });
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
  const datosValidos = createMateriaSchema.safeParse(values).success

  const onSubmit = (formData: CreateMateriaFormData) => {
    if (isPending) return
    mutate({
      data: formData
    });
  }

  if (!activeDepartamento || !activeDepartamento.departamentoId) {
    return(
      <EntityCreateSkeleton entity="materias" label="Cargando..." />
    )
  }

  if (areasQuery.isLoading) {
      return (
        <EntityCreateSkeleton entity="materias" label="Cargando áreas disponibles..." />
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
          <p className="text-yellow-700">No hay áreas registradas. Deben haber áreas registradas para poder crear materias.</p>
          {(activeRole === 'SYSTEM_ADMIN' || activeRole === 'DIRECCION_ADMINISTRATIVA' || activeRole === 'SECRETARIA') &&
            <Link href="/areas/crear">
              <Button>Crear área</Button>
            </Link>
          }
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <fieldset disabled={isPending} className="min-w-0 space-y-6">
      <div className="border-l-4 border-primary px-6 py-4 bg-primary/5 rounded-r-lg space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0">
          <div className="space-y-2">
            <Label htmlFor="nombre" className="text-sm font-semibold">
              Nombre de la materia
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
            <Label htmlFor="codigo" className="text-sm font-semibold">
              Código
            </Label>
            <Input
              id="codigo"
              {...register("codigo")}
              placeholder="1234"
              className={`border-2 focus:border-primary ${errors.codigo ? "border-red-500" : "border-border"}`}
            aria-invalid={!!errors.codigo}
              aria-describedby={errors.codigo ? "codigo-error" : undefined}
            />
            {errors.codigo && <span id="codigo-error" role="alert" className="text-red-500 text-sm">{errors.codigo.message}</span>}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0">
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

          <div className="space-y-2">
            <Label htmlFor="areaId" className="text-sm font-semibold">
              Area *
            </Label>
            <Select
              onValueChange={(value) => setValue("areaId", Number(value), { shouldValidate: true, shouldDirty: true })}
            >
              <SelectTrigger id="areaId" aria-invalid={!!errors.areaId} aria-describedby={errors.areaId ? "areaId-error" : undefined} className={`border-2 focus:border-primary ${errors.areaId ? "border-red-500" : "border-border"}`}>
                <SelectValue placeholder="Seleccionar área..." />
              </SelectTrigger>
              <SelectContent>
                {areas.map((area) => (
                  <SelectItem key={area.id} value={area.id?.toString() || ''}>
                    {area.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.areaId && <span id="areaId-error" role="alert" className="text-red-500 text-sm">{errors.areaId.message}</span>}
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
