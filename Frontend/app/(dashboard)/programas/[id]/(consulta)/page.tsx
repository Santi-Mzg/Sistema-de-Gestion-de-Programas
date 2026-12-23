"use client"

import { ProgramFormSkeleton } from "@/components/ui/loading-skeletons";

import { SyllabusView } from "@/components/pages/programa-view";
import { useRole } from "@/context/role-context";
import { useParams } from "next/navigation";

export default function Programa() {
  const { activeRole } = useRole()
  const { id } = useParams<{ id: string }>()


  if (!activeRole) {
    return(
      <ProgramFormSkeleton kind="consulta" label="Cargando..." />
    )
  }

    return (
      <SyllabusView id={Number(id)} />
    );
}
