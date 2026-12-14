"use client"

import { useRole } from "@/context/role-context"
import { DashboardSkeleton } from "@/components/ui/loading-skeletons"

export default function Loading() {
  const { activeRole } = useRole()
  return <DashboardSkeleton role={activeRole} label="Cargando panel..." />
}
