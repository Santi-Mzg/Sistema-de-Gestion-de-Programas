"use client"

import { getFormFieldErrors, formErrorMessage } from "@/lib/form-errors"

import { ProgramFormSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarConsultasPrograma } from "@/lib/invalidacion-consultas";

import { useEffect, useState, useRef } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ProgramaResponseDTO, EstadoPrograma, EstadoUpdateDTOAccion, Rol } from "@/app/api/generated/model"
import { getGetDraftQueryKey, getGetProgramaQueryKey, useActualizarEstado, useDeleteDraft, useFormatearAPA, useGetDraft, useGetPrograma, useDocenteCarga, useSaveDraft } from "@/app/api/generated/client"
import { AlertCircle, CheckCircle2, Sparkles, FileText } from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "@/hooks/use-toast"
import { ProgramaCarreraBlockView } from "./programa-carrera-block-view"
import { RechazoConCambiosDialog } from "../modals/rechazo-con-cambios-dialog"
import { tieneCambiosCargaDocente } from '@/lib/cambios-carga-programa';
import { useDept } from "@/context/dept-context"
import { useRole } from "@/context/role-context"
import { RejectionInfoCard } from "../ui/rejection-info-card"
import { useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog"
import { useHeader } from "@/context/header-context"
import { ProgramaDocenteFormData, ProgramaDocenteFormInput, programaDocenteSchema } from "@/lib/schemas/programa"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm, useWatch } from "react-hook-form"
import { LabelWithTooltip } from "../ui/label-with-tooltip"

interface SyllabusFormProps {
  id: number,
}

export function SyllabusDocenteForm({ id }: SyllabusFormProps) {
  const { activeDepartamento } = useDept();
  const { activeRole } = useRole();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [loadingPrograma, setLoadingPrograma] = useState(false)
  const [showDraft, setShowDraft] = useState(false)
  const [loadingDraft, setLoadingDraft] = useState(false);
  const [rechazDialogOpen, setRechazDialogOpen] = useState(false)

  const {
      register,
      setError,
      control,
      setValue,
      getValues,
      reset,
      handleSubmit,
      formState: { errors, isDirty }
    } = useForm<ProgramaDocenteFormInput, unknown, ProgramaDocenteFormData>({
        resolver: zodResolver(programaDocenteSchema),
        defaultValues: {
            cargaHorariaPractica: undefined,
            fundamentacion: undefined,
            objetivos: undefined,
            programaAnalitico: undefined,
            metodologia: undefined,
            modalidadEvaluacion: undefined,
            bibliografia: undefined,
        }
    })

  const hydratedContext = useRef("")

  const programaQuery = useGetPrograma(id,
    {
      query: {
        enabled: !!id,
        staleTime: 1000 * 60 * 5,
        queryKey: getGetProgramaQueryKey(id)
      }
    }
  );
  const programa: ProgramaResponseDTO | undefined = programaQuery.data;

  const ultimoEstado = programa?.historialEstados?.at(-1);
  const esRechazado = ultimoEstado?.estado === EstadoPrograma.RECHAZADO_A_DOCENTE;

  const { mutate: mutateSaveDraft } = useSaveDraft({
    mutation: {
      onError: () => toast({ title: "No se pudo guardar el borrador", description: "Sus cambios siguen en pantalla. Intente nuevamente cuando se restablezca la conexión.", variant: "destructive" }),
      onSuccess: () => {
        toast({
          description: "✓ Guardado",
          variant: "draft",
        })
      },
    },
  })
  const { mutate: mutateDeleteDraft } = useDeleteDraft()

  const { mutate: mutateDocente, isPending: isPendingDocente } = useDocenteCarga({
    mutation: {
      onSuccess: async () => {
        toast({
          title: "✓ Éxito",
          description: "Información cargada exitosamente",
          variant: "success",
        })

        // El backend elimina este draft junto con la transición.

        reset()

        await invalidarConsultasPrograma(queryClient, { departamentoId: activeDepartamento!.departamentoId!, programaId: id });

        router.push('/');

      },
        onError: (error: unknown) => {
          const fields = getFormFieldErrors(error, Object.keys(programaDocenteSchema.shape));
          if (Object.keys(fields).length) {
            for (const field of Object.keys(fields)) setError(field as Parameters<typeof setError>[0], { type: 'server', message: fields[field] });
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


  const { mutate: mutateEstado, isPending: isPendingEstado } = useActualizarEstado({
    mutation: {
      onSuccess: async (data, variables) => {
        setRechazDialogOpen(false)
        toast({
          title: "✓ Éxito",
          description: `Programa rechazado exitosamente`,
          variant: "success",
        })

        await invalidarConsultasPrograma(queryClient, { departamentoId: activeDepartamento!.departamentoId!, programaId: id });

        // El backend elimina este draft junto con la transición.

        router.push('/');
      },
      onError: (error: Error) => {
        toast({
          title: "✗ Error",
          description: formErrorMessage(error),
          variant: "destructive",
        })
      },
    }
  });

  useEffect(() => {
      const key = `${id}-${activeDepartamento?.departamentoId}`
      if (programa && (!isDirty || hydratedContext.current !== key)) {
          hydratedContext.current = key
          reset({
              cargaHorariaPractica: programa.cargaHorariaPractica || 0,
              fundamentacion: programa.fundamentacion || "",
              objetivos: programa.objetivos || "",
              programaAnalitico: programa.programaAnalitico || "",
              metodologia: programa.metodologia || "",
              modalidadEvaluacion: programa.modalidadEvaluacion || "",
              bibliografia: programa.bibliografia || "",
          });
      }
  }, [programa, id, activeDepartamento?.departamentoId, reset]); // Se ejecuta cuando 'programa' pasa de undefined a tener datos.


    const {setHeader} = useHeader();

    useEffect(() => {
      setHeader({
        title: programa ? `Programa de ${programa?.materia?.nombre} (${programa?.materia?.codigo}) - ${programa?.anio}` : "Nuevo programa académico",
        subtitle: "Formulario de carga de programa académico",
        badge: (
            <div className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
              esRechazado
                ? "bg-red-100 border border-amber-200"
                : "bg-primary/10"
              }`}>
              {esRechazado ? (
                  <>
                    <AlertCircle className="text-amber-600" size={20} />
                    <span className="font-semibold text-amber-700">Requiere correcciones</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="text-primary" size={20} />
                    <span className="font-semibold text-primary">En proceso de carga</span>
                  </>
                )}
            </div>
        ),
        icon: FileText
      })
    }, [programa]);

  const onSubmit = (data: ProgramaDocenteFormData) => {
    if (isPendingDocente || isPendingEstado) return
    mutateDocente({
      deptId: activeDepartamento!.departamentoId!,
      data: data,
      id: id
    });
  }

  const draftQuery = useGetDraft(
    activeDepartamento?.departamentoId ?? 0,
    programa?.materia?.id ?? 0,
    {
      rolActivo: activeRole as Rol, anio: programa?.anio ?? new Date().getFullYear(), programaId: id,
    },
    {
      query: {
        enabled: !!activeDepartamento?.departamentoId &&
                  !!programa?.materia?.id,
        staleTime: Infinity,
        refetchOnWindowFocus: false,
        gcTime: 0,
        retry: false,
        queryKey: getGetDraftQueryKey(
          activeDepartamento!.departamentoId!,
          programa?.materia?.id ?? 0,
          {
            rolActivo: activeRole as Rol, anio: programa?.anio ?? new Date().getFullYear(), programaId: id,
          }
        )
      }
    }
  );

  const [previousDraft, setPreviousDraft] = useState<typeof draftQuery.data>(undefined)
  if (previousDraft !== draftQuery.data) {
    setPreviousDraft(draftQuery.data)
    if (draftQuery.data?.payloadJson) setShowDraft(true)
  }

  const handleLoadDraft = () => {
    if (!draftQuery.data?.payloadJson) return

    setLoadingDraft(true)
    try {
      const draftData = JSON.parse(draftQuery.data.payloadJson)
      if (!draftData || typeof draftData !== "object" || Array.isArray(draftData)) throw new Error("Borrador inválido")
      reset(draftData)
      setShowDraft(false)

      toast({
        title: "Borrador recuperado",
        description: "Se restauró un borrador exitosamente",
        variant: "info",
      });
    } catch {
      toast({ title: "No se pudo recuperar el borrador", description: "Puede continuar completando el formulario.", variant: "destructive" })
    } finally {
      setLoadingDraft(false)
    }
  }

  const formValues = useWatch({
    control,
  })

  useEffect(() => {
    if (!isDirty || rechazDialogOpen || isPendingEstado || isPendingDocente) return
    if (!activeDepartamento?.departamentoId) return
    if (!programa?.materia?.id) return

    const handler = setTimeout(() => {
      mutateSaveDraft({
        deptId: activeDepartamento.departamentoId!,
        materiaId: programa.materia!.id!,
        params: {
          rolActivo: activeRole as Rol, anio: programa?.anio ?? new Date().getFullYear(), programaId: id,
        },
        data: {
          payloadJson: JSON.stringify(getValues()),
        },
      })
    }, 2000)

    return () => clearTimeout(handler)
  }, [
    rechazDialogOpen,
    isPendingEstado,
    formValues,
    isDirty,
    activeDepartamento?.departamentoId,
    programa?.materia?.id,
    activeRole,
    isPendingDocente,
    mutateSaveDraft,
    getValues,
  ])

  const handleRechazarConfirm = (destino: Rol, justificacion: string, guardarCambios: boolean) => {
    const data = {
      accion: EstadoUpdateDTOAccion.RECHAZAR,
      guardarCambios,
      cambios: guardarCambios ? getValues() : undefined,
      destinoRechazo: destino,
      justificacion,
    }
    mutateEstado({
      deptId: activeDepartamento?.departamentoId ?? 0,
      id: id,
      data: data,
      params: {
        rolActivo: activeRole as Rol,
      }
    });
  }

  const {mutate, isPending: isPendingFormatoAPA} = useFormatearAPA({
    mutation: {
      onSuccess: (data) => {
        setValue("bibliografia", data, {
          shouldDirty: true,
          shouldValidate: true,
        });

        toast({
          title: "✓ Formateo exitoso",
          description: "Formateo APA aplicado a la bibliografía",
          variant: "info",
        })
      },
      onError: (error: Error) => {
        toast({
          title: "✗ Error",
          description: "Error al formatear bibliografía: " + (formErrorMessage(error)),
          variant: "destructive",
        })
      }
    }
  })

  const handleFormatoAPA = async () => {
    const bibliografia = getValues("bibliografia");

    if(!bibliografia.trim())
      return

    mutate({ data: bibliografia })
  };

  if (programaQuery.isLoading) {
    return (
      <ProgramFormSkeleton kind="docente" label="Cargando datos del programa..." />
    )
  }

  if (programaQuery.error) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="text-red-600" size={24} />
          <p className="text-red-700">Error al obtener el programa</p>
        </div>
      </div>
    )
  }

  if (!programa || !programa.id) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
          <AlertCircle className="text-yellow-600" size={24} />
          <p className="text-yellow-700">El programa solicitado no existe o no pudo ser cargado</p>
        </div>
      </div>
    )
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-8">
        <fieldset disabled={isPendingDocente || isPendingEstado} className="min-w-0 space-y-8">
        {esRechazado && (
          <RejectionInfoCard estadoHistorico={ultimoEstado} />
        )}

        {/* BLOQUE ÚNICO */}
        <div className="border-l-4 border-primary px-3 py-4 sm:px-6 bg-primary/5 rounded-r-lg space-y-6">
          <h2 className="text-lg font-bold text-primary">Información básica</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0">
            <div className="space-y-2">
              <Label htmlFor="departamento" className="text-sm font-semibold text-foreground">
                Departamento
              </Label>
              <Input
                id="departamento"
                type="text"
                defaultValue={programa.materia?.departamento || ""}
                className="border-border focus:border-primary"
                readOnly
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="anio" className="text-sm font-semibold text-foreground">
                Año
              </Label>
              <Input
                id="anio"
                name="anio"
                defaultValue={programa.anio}
                className="border-border focus:border-primary"
                readOnly
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 [&>*]:min-w-0">
            <div className="space-y-2">
              <Label htmlFor="materia" className="text-sm font-semibold text-foreground">
                Materia
              </Label>
              <Input
                id="materia"
                type="text"
                defaultValue={programa.materia?.nombre}
                className="border-border focus:border-primary"
                readOnly
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="codigo" className="text-sm font-semibold text-foreground">
                Código
              </Label>
              <Input
                id="codigo"
                type="text"
                defaultValue={programa.materia?.codigo}
                className="border-border focus:border-primary"
                readOnly
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="area" className="text-sm font-semibold text-foreground">
                Área
              </Label>
              <Input
                id="area"
                type="text"
                defaultValue={programa.materia?.area}
                className="border-border focus:border-primary"
                readOnly
              />
            </div>
          </div>

         <div className="space-y-2">
            <Label htmlFor="docente" className="text-sm font-semibold text-foreground">
              Docente responsable
            </Label>
            <Input
              id="docente"
              type="text"
              defaultValue={programa.docenteResponsable?.apellido + " " + programa.docenteResponsable?.nombre + " (Legajo: " + programa.docenteResponsable?.legajo + ")" || ""}
              className="border-border focus:border-primary"
              readOnly
            />
          </div>
        </div>

        {/* BLOQUE MÚLTIPLE */}
        <div className="border-l-4 border-accent px-3 py-4 sm:px-6 bg-accent/5 rounded-r-lg">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-bold text-accent">Información por carrera</h2>
          </div>

          <div className={programa.bloqueMultiple && programa.bloqueMultiple?.length > 3 ? "space-y-6 max-h-[600px] overflow-y-auto pr-4 scrollbar-thin scrollbar-thumb-accent/20" : "space-y-6"}>
            {programa.bloqueMultiple?.map((block, index) => (
              <ProgramaCarreraBlockView
                key={index}
                block={block}
                index={index}
              />
            ))}
          </div>
        </div>

        {/* CONFIGURACIÓN GENERAL */}
        <div className="border-l-4 border-primary px-3 py-4 sm:px-6 bg-primary/5 rounded-r-lg space-y-6">
          <h2 className="text-lg font-bold text-primary">Cargas horarias y créditos</h2>

          {/* Carga Horaria */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 [&>*]:min-w-0">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-foreground">Cantidad de semanas</Label>
              <Input defaultValue={programa.cantidadSemanas || ""} readOnly className="border-border focus:border-primary" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-foreground">Carga horaria semanal</Label>
              <Input defaultValue={programa.cargaHorariaSemanal || ""} readOnly className="border-border focus:border-primary" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-foreground">Carga horaria total</Label>
              <Input defaultValue={programa.cargaHorariaTotal || ""} readOnly className="border-border focus:border-primary" />
            </div>
            <div className="space-y-2">
              <LabelWithTooltip
                label="Créditos"
                htmlFor="creditos"
                tooltip={
                  <>
                    <p>La cantidad de créditos de la asignatura conforme a la normativa vigente y su carga horaria.</p>
                  </>
                }
              />
              <Input defaultValue={programa.creditos || ""} readOnly className="border-border focus:border-primary" />
            </div>
            {/* Carga Práctica */}
            <div className="space-y-2">
              <Label htmlFor="cargaPractica" className="text-sm font-semibold text-foreground">
                Carga horaria práctica *
              </Label>
              <Input
                id="cargaPractica"
                type="number"
                {...register("cargaHorariaPractica", {
                  valueAsNumber: true,
                })}
                placeholder="ej: 64"
                min={0}
                max={programa.cargaHorariaTotal}
                className={`border-2 focus:border-primary ${
                  errors.cargaHorariaPractica
                    ? "border-red-500"
                    : "border-border"
                }`}
              />
              <div className="min-h-5">
                {errors.cargaHorariaPractica && (
                  <p className="text-sm text-red-500">
                    {errors.cargaHorariaPractica.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Campos de texto largo */}
        <div className="border-l-4 border-primary px-3 py-4 sm:px-6 bg-primary/5 rounded-r-lg space-y-6">
          <h2 className="text-lg font-bold text-primary">Contenido académico</h2>

          <div className="space-y-2">
            <LabelWithTooltip
              label="Fundamentación *"
              htmlFor="fundamentacion"
              tooltip={
                <>
                  <p>Indique fundamentación de la inclusión de la asignatura en el plan de estudio teniendo en cuenta los descriptores de conocimiento.</p>
                </>
              }
            />
            <Textarea
              id="fundamentacion"
              {...register("fundamentacion")}
              className={`border-border focus:border-primary min-h-24 resize-none bg-background ${
                  errors.fundamentacion
                    ? "border-red-500"
                    : "border-border"
              }`}
            />
            <div className="min-h-5">
              {errors.fundamentacion && (
                <p className="text-sm text-red-500">
                  {errors.fundamentacion.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <LabelWithTooltip
              label="Objetivos *"
              htmlFor="objetivos"
              tooltip={
                <>
                  <p>Indique los objetos de conocimiento que surgen de agrupar los contenidos que integran saberes del programa analítico.</p>
                </>
              }
            />
            <Textarea
              id="objetivos"
              {...register("objetivos")}
              className={`border-border focus:border-primary min-h-24 resize-none bg-background ${
                errors.objetivos
                ? "border-red-500"
                : "border-border"
              }`}
            />
            <div className="min-h-5">
              {errors.objetivos && (
                <p className="text-sm text-red-500">
                  {errors.objetivos.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <LabelWithTooltip
              label="Contenidos mínimos"
              htmlFor="contenidosMinimos"
              tooltip={
                <>
                  <p>Indique los contenidos mínimos que tiene que tener el programa de la materia</p>
                </>
              }
            />
            <Textarea
              id="contenidosMinimos"
              value={programa.contenidosMinimos}
              className="border-border focus:border-primary min-h-20 resize-none"
              disabled
            />
          </div>

          <div className="space-y-2">
            <LabelWithTooltip
              label="Programa analítico *"
              htmlFor="programa"
              tooltip={
                <>
                  <p>Indique la nómina de unidades temáticas y su desarrollo.</p>
                </>
              }
            />
            <Textarea
              id="programa"
              {...register("programaAnalitico")}
              className={`border-border focus:border-primary min-h-24 resize-none bg-background ${
                errors.programaAnalitico
                ? "border-red-500"
                : "border-border"
              }`}
            />
            <div className="min-h-5">
              {errors.programaAnalitico && (
                <p className="text-sm text-red-500">
                  {errors.programaAnalitico.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <LabelWithTooltip
              label="Metodología de enseñanza y actividades de aprendizaje *"
              htmlFor="metodologia"
              tooltip={
                <>
                  <p>
                    Indique las estrategias pedagógicas que utiliza en general y amplíe en caso de metodologías particulares. Desagregue cuando se trate de prácticas de
                    gabinete, laboratorios, trabajos transversales a diversas asignaturas, actividades remotas (sincrónicas o asincrónicas), viajes o visitas, trabajos de campo, etc.
                  </p>
                </>
              }
            />
            <Textarea
              id="metodologia"
              {...register("metodologia")}
              className={`border-border focus:border-primary min-h-24 resize-none bg-background ${
                errors.metodologia
                ? "border-red-500"
                : "border-border"
              }`}
            />
            <div className="min-h-5">
              {errors.metodologia && (
                <p className="text-sm text-red-500">
                  {errors.metodologia.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <LabelWithTooltip
              label="Sistema de evaluación *"
              htmlFor="modalidadEvaluacion"
              tooltip={
                <>
                  <p>
                    Describa el proceso de evaluación que aplica: parciales, entregas, trabajos prácticos, presentaciones orales, trabajos integradores, proyectos, etc. Incluya el sistema de Promoción adoptado (obligatorio según CSU 546/21)
                  </p>
                </>
              }
            />
            <Textarea
              {...register("modalidadEvaluacion")}
              className={`border-border focus:border-primary min-h-24 resize-none bg-background ${
                errors.modalidadEvaluacion
                ? "border-red-500"
                : "border-border"
              }`}
            />
            <div className="min-h-5">
              {errors.modalidadEvaluacion && (
                <p className="text-sm text-red-500">
                  {errors.modalidadEvaluacion.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between">
              <LabelWithTooltip
                label="Bibliografía *"
                htmlFor="bibliografia"
                tooltip={
                  <>
                    <p>Ingrese la bibliografía obligatoria y complementaria de la asignatura. Puede utilizar el botón &apos;Formatear&apos; para adecuar automáticamente las referencias al formato APA.</p>
                  </>
                }
              />
              <LoadingButton
                type="button"
                onClick={handleFormatoAPA}
                disabled={isPendingFormatoAPA || !getValues('bibliografia')?.trim()}
                className="flex bg-primary hover:bg-accent text-primary-foreground font-medium"
                title="Formatear bibliografía al estilo APA con AI"
                loading={isPendingFormatoAPA}
                loadingText="Formateando..."
              >
                <Sparkles size={18} />Formatear
              </LoadingButton>
            </div>
            <Textarea
              id="bibliografia"
              {...register("bibliografia")}
              className={`border-border focus:border-primary min-h-24 resize-none bg-background ${
                errors.bibliografia
                ? "border-red-500"
                : "border-border"
              }`}
              disabled={isPendingFormatoAPA}
            />
            <div className="min-h-5">
              {errors.bibliografia && (
                <p className="text-sm text-red-500">
                  {errors.bibliografia.message}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-border">
          <LoadingButton
            type="button"
            onClick={handleSubmit(onSubmit)}
            disabled={isPendingDocente || isPendingFormatoAPA || isPendingEstado}
            className="flex-1 bg-primary hover:bg-accent text-primary-foreground font-medium"
            loading={isPendingDocente}
            loadingText="Cargando..."
          >
            Cargar programa
          </LoadingButton>
          {
            <Button
              type="button"
              onClick={() => setRechazDialogOpen(true)}
              disabled={isPendingDocente || isPendingEstado}
              className="flex-1 bg-red-600 hover:bg-red-700 text-white"
            >
              ✕ Rechazar
            </Button>
          }
          <Button
            type="button"
            onClick={() => router.back()}
            variant="outline"
            className="flex-1 border-border text-foreground hover:bg-muted bg-transparent"
          >
            Cancelar
          </Button>
        </div>

        {/* RECHAZO DIALOG */}
        <RechazoConCambiosDialog
          hayCambios={tieneCambiosCargaDocente(getValues(), programa)}
          open={rechazDialogOpen}
          onOpenChange={setRechazDialogOpen}
          onConfirm={handleRechazarConfirm}
          isLoading={isPendingEstado}
        />
      </fieldset>
      </form>

      <Dialog open={!!showDraft} onOpenChange={(open: boolean) => !open && setShowDraft(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-accent flex items-center gap-2">
              <FileText size={24} />
              Borrador encontrado
            </DialogTitle>
            <DialogDescription className="text-base pt-2">
              Se encontró un borrador. ¿Desea cargarlo?
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setShowDraft(false)
              }}
              className="border-2"
            >
              Cancelar
            </Button>
            <Button
              variant="secondary"
              onClick={handleLoadDraft}
              className="bg-destructive"
            >
              Cargar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
