"use client"

import { EntityDetailSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCoordinacionArea, invalidarCambioArea } from "@/lib/invalidacion-consultas";

import { useFormValidation } from "@/hooks/use-form-validation"
import { useEntityForm, hasFormChanges } from "@/hooks/use-entity-form"
import { areaSchema } from "@/lib/schemas/area"

import type React from "react"

import { useState, useEffect } from "react"
import { useParams, useRouter } from "next/navigation"
import { Save, AlertCircle, Layers, Building2, User } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { AreaResponseDTO, AreaCreateDTO, UserResponseDTO, UserResponseReducedDTO } from "@/app/api/generated/model"
import {
  getGetAreaQueryKey,
  useGetArea,
  useUpdateArea,
  getCandidatosQueryKey,
  useAsignarCoordinador,
  useCandidatos,
  useListUsersDepartamento,
} from "@/app/api/generated/client";
import { useDept } from "@/context/dept-context"
import { useRole } from "@/context/role-context"
import { useHeader } from "@/context/header-context"
import { toast } from "@/hooks/use-toast"
import { formErrorMessage } from "@/lib/form-errors"
import axios from "axios"
import { useQueryClient } from "@tanstack/react-query";

import { UserSelectorDialog } from '@/components/modals/user-selector-dialog';

export default function EditAreaPage() {
  const { activeRole } = useRole()
  const { activeDepartamento } = useDept()
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const queryClient = useQueryClient();


  const { setHeader } = useHeader()

  const [selectorOpen, setSelectorOpen] = useState(false);
  const deptId = activeDepartamento?.departamentoId ?? 0;
  const havePermissions = activeRole === 'SYSTEM_ADMIN' || activeRole === 'DIRECCION_ADMINISTRATIVA' || activeRole === 'SECRETARIA';
  const asignacion = useAsignarCoordinador();
  const candidatosParams = { rolActivo: activeRole! };
  const candidatos = useCandidatos(deptId, candidatosParams, { query: {
    enabled: !!deptId && havePermissions,
    queryKey: getCandidatosQueryKey(deptId, candidatosParams),
  } });
  const asignar = async (usuarioId: number | null) => {
    if (!deptId || !activeRole || !havePermissions) return;
    try {
      await asignacion.mutateAsync({ deptId, id: Number(id), params: { rolActivo: activeRole }, data: usuarioId === null ? {} : { usuarioId } });
      await invalidarCoordinacionArea(queryClient, deptId, Number(id));
      toast({ title: '✓ Éxito', description: usuarioId ? 'Coordinación asignada' : 'Coordinación desasignada', variant: 'success' });
      return true;
    } catch (error) {
      toast({ title: '✗ Error', description: axios.isAxiosError(error) ? error.response?.data?.errors?.Error ?? 'No se pudo actualizar la coordinación' : 'No se pudo actualizar la coordinación', variant: 'destructive' });
      return false;
    }
  };


  const areaQuery = useGetArea(Number(id),
    {
      query: {
        staleTime: 1000 * 60 * 5,
        queryKey: getGetAreaQueryKey(Number(id))
      }
    }
  );
  const area: AreaResponseDTO | undefined = areaQuery.data;

  useEffect(() => {
    setHeader({
      title: `Área ${area?.nombre ?? ""}`,
      subtitle: " ",
      icon: Layers,
    })
  }, [area])

  const [formData, setFormData, initialFormData] = useEntityForm<AreaCreateDTO>({
    nombre: area?.nombre ?? ""
  }, `${id}-${activeDepartamento?.departamentoId}`)
  const validation = useFormValidation(areaSchema, formData)
  const hayCambios = hasFormChanges(areaSchema, formData, initialFormData)

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    validation.clearFieldError(name)
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

    const { mutate: mutateDpto, isPending } = useUpdateArea({
        mutation: {
          onSuccess: () => {
            toast({
              title: "✓ Éxito",
              description: "Información actualizada exitosamente",
              variant: "success",
            })

            void invalidarCambioArea(queryClient, { departamentoId: activeDepartamento?.departamentoId, areaId: Number(id) });

            router.push('/areas');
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

  const puedeGuardar = !!area?.id && (havePermissions) && validation.valid && hayCambios && !isPending
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const data = validation.validateSubmit()
    if (!puedeGuardar || !area?.id || !data) return
    mutateDpto({ id: area.id, data })
  }

  if (!activeDepartamento || !activeDepartamento.departamentoId || !activeRole) {
    return(
      <EntityDetailSkeleton entity="areas" role={activeRole} label="Cargando datos del área..." />
    )
  }

  if (areaQuery.isLoading) {
    return (
      <EntityDetailSkeleton entity="areas" role={activeRole} label="Cargando datos del área..." />
    )
  }

  if (areaQuery.error) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="text-red-600" size={24} />
          <p className="text-red-700">Error al obtener el área</p>
        </div>
      </div>
    )
  }

  if (!area || !area.id) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="text-yellow-600" size={24} />
          <p className="text-yellow-700">El área solicitada no existe o no pudo ser cargada</p>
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
                <CardDescription className="text-base">Datos del área</CardDescription>
              </CardHeader>
              <CardContent className="p-6">
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  <fieldset disabled={isPending} className="min-w-0 space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="nombre" className="text-sm font-semibold">
                      Nombre del área *
                    </Label>
                    <Input
                      id="nombre"
                      name="nombre"
                      {...validation.fieldProps("nombre")}
                      value={formData.nombre}
                      onChange={handleChange}
                      placeholder="Ej: Area de Agronomía"
                      required
                      className="border-2 border-border focus:border-primary"
                      readOnly={!havePermissions}
                    />
                    {validation.errors.nombre && <p id="nombre-error" role="alert" className="text-red-500 text-sm">{validation.errors.nombre}</p>}
                  </div>

                  {havePermissions && (
                    <div className="flex gap-3 pt-4 border-t-2 border-border">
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
                  )}
                </fieldset>
                </form>
              </CardContent>
            </Card>
          </div>
          {/* Coordinación de Área - 1 columna */}
          <div className="lg:col-span-1">
            <Card className="border-2 border-primary/30 shadow-xl sticky top-8">
              <CardHeader className="bg-linear-to-br from-primary/10 to-accent/10 border-b-2 border-primary/20">
                <CardTitle className="text-xl text-primary flex items-center gap-2">
                  <User size={22} />
                  Coordinación de área
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {area.coordinador ? (
                  <div className="space-y-6">
                    {/* Current Director Display */}
                    <div className="bg-linear-to-br from-muted/50 to-muted/30 rounded-xl p-5 border-2 border-border">
                      <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                        Coordinador actual
                      </p>
                      <div className="flex flex-col items-center text-center gap-3">
                        <div>
                          <p className="font-bold text-lg text-foreground">
                            {area.coordinador.apellido} {area.coordinador.nombre}
                          </p>
                          <p className="text-sm text-muted-foreground mt-1">
                            Legajo: {area.coordinador.legajo}
                          </p>
                        </div>
                      </div>
                    </div>

                    {havePermissions && (
                      <div className="space-y-3"><LoadingButton
                        onClick={() => setSelectorOpen(true)}
                        className="w-full bg-primary hover:bg-primary/90 py-6 text-base font-semibold"
                        disabled={asignacion.isPending}
                        loading={asignacion.isPending}
                        loadingText="Asignando..."
                      >
                        <User size={18} className="mr-2" />Cambiar coordinador
                      </LoadingButton>
                      <Button variant="outline" className="w-full py-6 text-base font-semibold" onClick={() => asignar(null)} disabled={asignacion.isPending}>Desasignar coordinador</Button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-muted/30 rounded-xl p-6 text-center border-2 border-dashed border-border">
                      <User size={48} className="mx-auto text-muted-foreground mb-3 opacity-50" />
                      <p className="text-sm text-muted-foreground">No hay coordinador asignado</p>
                    </div>
                    {havePermissions && (
                      <LoadingButton
                        onClick={() => setSelectorOpen(true)}
                        className="w-full bg-primary hover:bg-primary/90 py-6 text-base font-semibold"
                        disabled={asignacion.isPending}
                        loading={asignacion.isPending}
                        loadingText="Asignando..."
                      >
                        <User size={18} className="mr-2" />Asignar coordinador
                      </LoadingButton>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
        {havePermissions && <UserSelectorDialog open={selectorOpen} onOpenChange={setSelectorOpen}
          onConfirm={usuario => usuario.id ? asignar(usuario.id) : false} currentUser={area.coordinador}
          availableUsers={candidatos.data} title="Seleccionar coordinador de área"
          description="Elige un usuario del departamento para asignar la coordinación del área"
          roleLabel="Coordinador actual" confirmLabel="Asignar coordinador" isLoading={candidatos.isLoading || asignacion.isPending} />}
      </div>
    </div>
  )
}
