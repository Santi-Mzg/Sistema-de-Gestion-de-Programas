import axios from "axios"

export function getFormFieldErrors(error: unknown, fields: readonly string[]): Record<string, string> {
  if (!axios.isAxiosError(error)) return {}
  const errors = error.response?.data?.errors
  if (!errors || typeof errors !== "object") return {}
  return Object.fromEntries(Object.entries(errors).filter(([field, message]) =>
    fields.some(allowed => field === allowed || field.startsWith(`${allowed}.`))
    && typeof message === "string" && message.trim())) as Record<string, string>
}

export function formErrorMessage(
  error: unknown,
  fallback = "No se pudo guardar. Intente nuevamente.",
  preference: "detail" | "summary" = "detail",
): string {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data
    if (preference === "summary") return body?.errors?.Error || body?.message || fallback
    const fieldError = Object.values(body?.errors ?? {}).find(value => typeof value === "string")
    return body?.errors?.Error || body?.generalErrors?.[0] || (typeof fieldError === "string" ? fieldError : undefined) || body?.detail || body?.message || fallback
  }
  return error instanceof Error ? error.message : fallback
}
