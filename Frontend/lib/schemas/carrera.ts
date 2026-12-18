import { z } from "zod";

const currentYear = new Date().getFullYear();

export const editCarreraSchema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio").max(100, "El nombre no puede superar los 100 caracteres"),
  duracion: z.string().trim().min(1, "La duración es obligatoria")
    .max(10, "La duración es demasiado grande")
    .refine(value => /^[0-9]+$/.test(value) && Number(value)>0 && Number(value)<=2147483647,
      "La duración debe ser un número entero mayor que cero"),
});

export const carreraPlanSchema = z.object({
  anio: z.string().regex(/^[0-9]{4}$/, "Seleccione un año válido")
    .refine(value => Number(value)>=2000 && Number(value)<=new Date().getFullYear(), "Seleccione un año entre 2000 y el actual"),
  version: z.number({ error: "La versión es obligatoria" }).int("La versión debe ser un número entero")
    .min(1, "La versión debe ser mayor a 0").max(2147483647, "La versión es demasiado grande"),
});

export const createCarreraSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, "El nombre es obligatorio")
    .max(100, "El nombre no puede superar los 100 caracteres"),

  planAnio: z
    .string({
      error: "Debe seleccionar un año",
    })
    .min(1, "Debe seleccionar un año")
    .regex(/^[0-9]{4}$/, "Seleccione un año válido")
    .refine(
      (value) => {
        const year = Number(value);
        return year >= 2000 && year <= currentYear;
      },
      {
        message: "Año inválido",
      }
    ),

  planVersion: z.preprocess(
    (value) => (Number.isNaN(value) ? undefined : value),
    z
      .number({
        error: "La versión es obligatoria"
      })
      .int("La versión debe ser un número entero")
      .max(2147483647, "La versión es demasiado grande")
      .min(1, "La versión debe ser mayor a 0")
  ),

  duracion: editCarreraSchema.shape.duracion
});

export type CreateCarreraFormInput = z.input<typeof createCarreraSchema>;
export type CreateCarreraFormData = z.output<typeof createCarreraSchema>;
