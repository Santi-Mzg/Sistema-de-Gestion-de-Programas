"use client"

import { ProgramFormSkeleton } from "@/components/ui/loading-skeletons";

import { SyllabusCreationForm } from "@/components/forms/programa-creation-form";
import { useRole } from "@/context/role-context";
import { useDept } from "@/context/dept-context";
import { useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Suspense } from "react";

function FormularioConMateriaInicial() {
    const searchParams = useSearchParams();
    const { activeDepartamento } = useDept();
    const materiaIdInicial = searchParams.get("materiaId");

    return <SyllabusCreationForm
      key={JSON.stringify([activeDepartamento?.departamentoId, materiaIdInicial])}
      materiaIdInicial={materiaIdInicial} />;
}

export default function CrearPrograma() {
    const { activeRole } = useRole()


    if (!activeRole) {
      return(
        <ProgramFormSkeleton kind="creacion" label="Cargando..." />
      )
    }

    if(activeRole !== "ADMINISTRACION") {
      return (
        <div className="p-8 max-w-7xl mx-auto">
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="text-red-600" size={24} />
            <p className="text-red-700">No tienes permisos para cargar programas</p>
          </div>
        </div>
      )
    }

    return (
      <Suspense fallback={
        <ProgramFormSkeleton kind="creacion" label="Cargando..." />
      }>
        <FormularioConMateriaInicial />
      </Suspense>
    );
}
