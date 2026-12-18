import { useState } from "react"
import { z } from "zod"

/** Una respuesta nueva actualiza un formulario limpio; nunca reemplaza una edición local. */
export function useEntityForm<T>(initial: T, key: string) {
  const [state, setState] = useState({ key, initial, values: initial })
  const dirty = JSON.stringify(state.values) !== JSON.stringify(state.initial)
  const confirmed = JSON.stringify(initial) === JSON.stringify(state.values)
  if (state.key !== key || ((!dirty || confirmed) && JSON.stringify(initial) !== JSON.stringify(state.initial))) {
    setState({ key, initial, values: initial })
  }
  const setValues = (next: T | ((previous: T) => T)) => setState(previous => ({ ...previous,
    values: typeof next === "function" ? (next as (value: T) => T)(previous.values) : next,
  }))
  return [state.values, setValues, state.initial] as const
}

export function hasFormChanges(schema: z.ZodType, values: unknown, initial: unknown): boolean {
  const current = schema.safeParse(values), original = schema.safeParse(initial)
  return current.success && (!original.success || JSON.stringify(current.data) !== JSON.stringify(original.data))
}
