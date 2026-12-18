import { Rol } from "@/app/api/generated/model"
import { z } from "zod"

const soloLetrasYEspacios = /^\p{L}[\p{L}\p{M}]*(?: +\p{L}[\p{L}\p{M}]*)*$/u

export const userDetailsSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es requerido")
    .min(3, "El nombre debe tener al menos 3 caracteres")
    .max(100, "El nombre no puede superar los 100 caracteres")
    .regex(soloLetrasYEspacios, "El nombre solo debe contener letras y espacios"),
  apellido: z.string().trim().min(1, "El apellido es requerido")
    .min(2, "El apellido debe tener al menos 2 caracteres")
    .max(100, "El apellido no puede superar los 100 caracteres")
    .regex(soloLetrasYEspacios, "El apellido solo debe contener letras y espacios"),
  legajo: z.string().trim().min(1, "El legajo es requerido")
    .regex(/^[0-9]+$/, "El legajo solo debe contener números"),
  email: z.string().trim().min(1, "El correo electrónico es requerido")
    .max(254, "El correo electrónico no puede superar los 254 caracteres")
    .email("Ingresa un correo electrónico válido"),
})

export const createUserSchema = userDetailsSchema.extend({
    nombre: userDetailsSchema.shape.nombre.min(3, "El nombre debe tener al menos 3 caracteres"),
    apellido: userDetailsSchema.shape.apellido.min(2, "El apellido debe tener al menos 2 caracteres"),
    roles: z.array(z.enum([
      Rol.ADMINISTRACION,
      Rol.DOCENTE
    ])).min(1, "Selecciona al menos un rol"),
  })
export type CreateUserFormData = z.infer<typeof createUserSchema>
