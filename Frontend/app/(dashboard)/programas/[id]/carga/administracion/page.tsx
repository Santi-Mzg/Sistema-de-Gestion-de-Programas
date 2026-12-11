"use client"

import { ProgramFormSkeleton } from "@/components/ui/loading-skeletons";

import { SyllabusAdministrativoForm } from "@/components/forms/programa-administracion-form";
import { useRole } from "@/context/role-context";
import { AlertCircle } from "lucide-react";
import { useParams } from "next/navigation";

export default function CompletarPrograma() {
  const { id } = useParams<{ id: string }>()
  const { activeRole } = useRole()

  // const programa: ProgramaResponseDTO = useGetPrograma(Number(id)).data!;

  // if (!programa || !programa.id) {
  //   return <div className="p-8 max-w-7xl mx-auto">No se ha podido cargar el programa solicitado.</div>;
  // }

  //   // 💡 Esta es la función que se pasa al formulario
  //   const handleFormSubmit = (data: ProgramaCargaDocenteDTO) => {
  //     // La función 'mutate' espera el objeto { data: T } si no se especificó un mutator diferente
  //     mutate({ id: programa.id!, data });
  //   };


    if (!activeRole) {
      return(
        <ProgramFormSkeleton kind="administracion" label="Cargando..." />
      )
    }

    if(activeRole !== "ADMINISTRACION") {
      return (
        <div className="p-8 max-w-7xl mx-auto">
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="text-red-600" size={24} />
            <p className="text-red-700">No tienes permisos para completar programas</p>
          </div>
        </div>
      )
    }

    return (
      <SyllabusAdministrativoForm id={Number(id)} />
    );
}
