"use client";

import { EntityListSkeleton } from "@/components/ui/loading-skeletons";
import { useRole } from "@/context/role-context";
import { RefreshIndicator } from "@/components/ui/loading-spinner";

import { getListDepartamentosQueryKey, useListDepartamentos } from "@/app/api/generated/client";
import { DepartamentoResponseDTO } from "@/app/api/generated/model";
import { DepartamentosList } from "@/components/pages/departamentos-list"
import { AlertCircle } from "lucide-react";

export default function Departamentos() {
  const { activeRole } = useRole();
  const departamentosQuery = useListDepartamentos(
    {
      query: {
        staleTime: 1000 * 60 * 5,
        queryKey: getListDepartamentosQueryKey()
      }
    }
  );
  const departamentos: DepartamentoResponseDTO[] | undefined = departamentosQuery.data;

  if (departamentosQuery.isLoading) {
    return (
      <EntityListSkeleton entity="departamentos" role={activeRole} label="Cargando datos de los departamentos..." />
    )
  }

  if (departamentosQuery.error) {
    return (
      <div className="p-8 max-w-7xl mx-auto">
        <div className="flex items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-lg">
          <AlertCircle className="text-red-600" size={24} />
          <p className="text-red-700">Error al obtener los departamentos</p>
        </div>
      </div>
    )
  }
  
    return (
      <>
        <RefreshIndicator active={departamentosQuery.isFetching && departamentosQuery.data !== undefined} text="Actualizando departamentos..." />
        <DepartamentosList departamentos={departamentos} />
      </>
    )
}
