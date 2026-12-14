"use client"

import type { PropsWithChildren } from "react"
import { AuthProvider } from "@/context/auth-context"
import { DepartamentoProvider } from "@/context/dept-context"
import { RoleProvider } from "@/context/role-context"

export function SessionProvider({ children }: PropsWithChildren) {
  return (
    <AuthProvider>
      <DepartamentoProvider>
        <RoleProvider>{children}</RoleProvider>
      </DepartamentoProvider>
    </AuthProvider>
  )
}
