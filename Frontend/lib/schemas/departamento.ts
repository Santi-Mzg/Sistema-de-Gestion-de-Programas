import { z } from "zod";

export const departamentoSchema = z.object({
  nombre: z
    .string()
    .trim()
    .min(1, "El nombre es requerido")
    .min(3, "El nombre debe tener al menos 3 caracteres")
    .max(100, "El nombre no puede superar los 100 caracteres"),

  email:
    z.string().trim()
    .min(1, "El correo electrónico es requerido")
    .max(254, "El correo electrónico no puede superar los 254 caracteres")
    .email("Ingrese un correo electrónico válido"),

  direccion:
    z.string().trim()
    .max(255, "La dirección no puede superar los 255 caracteres"),

  telefono:
    z.string().trim().max(30, "El teléfono no puede superar los 30 caracteres"),

  sitioWeb: z.string().trim().max(2048, "La URL es demasiado larga")
    .refine(value => {
      if (!value) return true;
      try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !!url.hostname; }
      catch { return false; }
    }, "Ingrese una URL válida que comience con http:// o https://")
});


export type DepartamentoFormInput = z.input<typeof departamentoSchema>;
export type DepartamentoFormData = z.output<typeof departamentoSchema>;
