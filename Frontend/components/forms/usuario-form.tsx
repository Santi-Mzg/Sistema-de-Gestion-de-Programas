"use client"

import { EntityCreateSkeleton } from "@/components/ui/loading-skeletons";
import { LoadingButton } from "@/components/ui/loading-button";

import { invalidarCambioUsuario } from "@/lib/invalidacion-consultas";

import { Label } from "@/components/ui/label"
import { UserCreateDTO, Rol } from "@/app/api/generated/model"
import { useCreateUser } from "@/app/api/generated/client"
import { useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { useDept } from "@/context/dept-context"
import { toast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react"
import { useHeader } from "@/context/header-context"
import { Users } from "lucide-react"
import { CreateUserFormData, createUserSchema } from "@/lib/schemas/user"
import { Input } from "../ui/input"
import { getFormFieldErrors, formErrorMessage } from "@/lib/form-errors"

const ROLES_PERMITIDOS = [
  Rol.ADMINISTRACION,
  Rol.DOCENTE
];

const AVAILABLE_ROLES = ROLES_PERMITIDOS.map((value) => {
  let label = value.charAt(0) + value.slice(1).toLowerCase().replaceAll("_", " ");

  if (value === Rol.ADMINISTRACION) {
      label = "Administración";
    }

  return { value, label };
});

export function UsuarioForm() {
  const router = useRouter();
  const { activeDepartamento } = useDept()
  const queryClient = useQueryClient();

  const { setHeader } = useHeader()

  useEffect(() => {
    setHeader({
      title: `Crear usuario`,
      subtitle: "Formulario de creación de un nuevo usuario ",
      icon: Users,
    })
  }, [])

  const {
    register,
    handleSubmit,
    formState: { errors },
    reset,
    control,
    setValue,
    setError,
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    mode: "onTouched",
    defaultValues: { nombre: "", apellido: "", legajo: "", email: "", roles: [] }
  })

  const { mutate, isPending } = useCreateUser({
    mutation: {
      onSuccess: () => {
        toast({
          title: "✓ Éxito",
          description: "Información cargada exitosamente",
          variant: "success",
        })

        reset()

        void invalidarCambioUsuario(queryClient, { departamentoId: activeDepartamento?.departamentoId });

        router.push('/usuarios');
      },
        onError: (error: unknown) => {
          const fieldErrors = getFormFieldErrors(error, Object.keys(createUserSchema.shape));
          if (Object.keys(fieldErrors).length) {
            for (const field of Object.keys(fieldErrors) as (keyof CreateUserFormData)[]) {
              if (fieldErrors[field]) setError(field, { type: "server", message: fieldErrors[field] });
            }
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

  const onSubmit = (formData: CreateUserFormData) => {
    if (isPending) return
      const requestData: UserCreateDTO = {
        nombre: formData.nombre,
        apellido: formData.apellido,
        legajo: formData.legajo,
        email: formData.email,
        roles: formData.roles as Rol[],
      }

    mutate({
      deptId: activeDepartamento!.departamentoId!,
      data: requestData
    });
  };

  const values = useWatch({ control });
  const selectedRoles = values.roles ?? [];
  const datosValidos = createUserSchema.safeParse(values).success;

  if (!activeDepartamento || !activeDepartamento.departamentoId) {
    return(
      <EntityCreateSkeleton entity="usuarios" label="Cargando departamento..." />
    )
  }


  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      <fieldset disabled={isPending} className="min-w-0 space-y-6">
      {/* INPUT ESTÁNDAR */}
      <div className="border-l-4 border-primary px-6 py-4 bg-primary/5 rounded-r-lg space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0">
          <div className="space-y-2">
            <Label htmlFor="apellido" className="text-sm font-semibold">Apellido *</Label>
            <Input
              id="apellido"
              required
              aria-invalid={!!errors.apellido}
              aria-describedby={errors.apellido ? "apellido-error" : undefined}
              {...register("apellido")}
              className={`border-2 focus:border-primary ${errors.apellido ? "border-red-500" : "border-border"}`}
            />
            {errors.apellido && <span id="apellido-error" role="alert" className="text-red-500 text-sm">{errors.apellido.message}</span>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="nombre" className="text-sm font-semibold">Nombre *</Label>
            <Input
              id="nombre"
              required
              aria-invalid={!!errors.nombre}
              aria-describedby={errors.nombre ? "nombre-error" : undefined}
              {...register("nombre")}
              className={`border-2 focus:border-primary ${errors.nombre ? "border-red-500" : "border-border"}`}
            />
            {errors.nombre && <span id="nombre-error" role="alert" className="text-red-500 text-sm">{errors.nombre.message}</span>}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 [&>*]:min-w-0">
          <div className="space-y-2">
            <Label htmlFor="legajo" className="text-sm font-semibold">Legajo *</Label>
            <Input
              id="legajo"
              type="text"
              required
              aria-invalid={!!errors.legajo}
              aria-describedby={errors.legajo ? "legajo-error" : undefined}
              inputMode="numeric"
              {...register("legajo")}
              className={`border-2 focus:border-primary ${errors.legajo ? "border-red-500" : "border-border"}`}
            />
            {errors.legajo && <span id="legajo-error" role="alert" className="text-red-500 text-sm">{errors.legajo.message}</span>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email" className="text-sm font-semibold">Email *</Label>
            <Input
              id="email"
              type="email"
              required
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
              className={`border-2 focus:border-primary ${errors.email ? "border-red-500" : "border-border"}`}
            />
            {errors.email && <span id="email-error" role="alert" className="text-red-500 text-sm">{errors.email.message}</span>}
          </div>
        </div>


        {/* MANEJO DE ROLES (Checkbox) */}
        <div className="space-y-3">
          <Label className="text-sm font-semibold">Roles *</Label>
          <div className="flex-col space-y-3">
            {AVAILABLE_ROLES.map(({ value, label }) => (
              <label key={value} className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  value={value}
                  checked={selectedRoles?.includes(value)}
                  onChange={(e) => {
                    const isChecked = e.target.checked;
                    const nextRoles = isChecked
                      ? [...selectedRoles, value]
                      : selectedRoles.filter((r) => r !== value);

                    setValue("roles", nextRoles, { shouldValidate: true, shouldTouch: true });
                  }}
                />
                <span className="text-sm font-medium text-gray-700">{label}</span>
              </label>
            ))}
          </div>
          {errors.roles && <span className="text-red-500 text-sm">{errors.roles.message}</span>}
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
