import { useState } from "react"
import { z } from "zod"
import { getFormFieldErrors } from "@/lib/form-errors"

export function useFormValidation<S extends z.ZodRawShape>(schema: z.ZodObject<S>, values: unknown) {
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({})
  const parsed = schema.safeParse(values)
  const errors = { ...serverErrors }
  if (!parsed.success) for (const issue of parsed.error.issues) {
    const field = String(issue.path[0])
    if ((touched[field] || submitted) && !errors[field]) errors[field] = issue.message
  }
  return {
    errors, data: parsed.success ? parsed.data : undefined,
    valid: parsed.success && Object.keys(serverErrors).length === 0,
    fieldProps: (field: string) => ({
      onBlur: () => setTouched(previous => ({ ...previous, [field]: true })),
      "aria-invalid": !!errors[field], "aria-describedby": errors[field] ? `${field}-error` : undefined,
    }),
    clearFieldError: (field: string) => setServerErrors(previous => {
      const next = { ...previous }; delete next[field]; return next
    }),
    validateSubmit: () => {
      setSubmitted(true)
      return parsed.success && Object.keys(serverErrors).length === 0 ? parsed.data : undefined
    },
    handleServerError: (error: unknown) => {
      const fields = getFormFieldErrors(error, Object.keys(schema.shape))
      if (!Object.keys(fields).length) return false
      setServerErrors(fields); return true
    },
  }
}
