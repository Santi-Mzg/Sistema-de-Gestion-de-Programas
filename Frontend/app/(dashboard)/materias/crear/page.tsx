"use client"

import { EntityCreateSkeleton } from "@/components/ui/loading-skeletons";

import { MateriaForm } from "@/components/forms/materia-form";
import { useRole } from "@/context/role-context";
import { AlertCircle } from "lucide-react";

export default function CrearMateria() {
    const { activeRole } = useRole()

    if (!activeRole) {
      return(
        <EntityCreateSkeleton entity="materias" label="Cargando..." />
      )
    }

    if (!(activeRole === 'SYSTEM_ADMIN' || activeRole === 'DIRECCION_ADMINISTRATIVA' || activeRole === 'SECRETARIA' || activeRole === 'ADMINISTRACION')) {
      return (
        <div className="p-8 max-w-7xl mx-auto">
          <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
            <AlertCircle className="text-red-600" size={24} />
            <p className="text-red-700">No tienes permisos para crear materias</p>
          </div>
        </div>
      )
    }
  
    return (
      <MateriaForm />
    );
}
