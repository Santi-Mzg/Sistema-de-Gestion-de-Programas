"use client";

import { useState } from 'react';
import Link from 'next/link';
import { AlertCircle, Eye, Plus, Search } from 'lucide-react';
import type { Rol } from '@/app/api/generated/model';
import { getListMateriasSinProgramaQueryKey, useListMateriasSinPrograma } from '@/app/api/generated/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { PageNavigation } from '@/components/nav/page-nav';
import { useMobileView } from '@/hooks/use-mobile-view';
import { MissingProgramsSkeleton } from "@/components/ui/loading-skeletons";
import { RefreshIndicator } from '@/components/ui/loading-spinner';

export function MateriasSinProgramaCard({ deptId, rol }: { deptId: number; rol: Rol }) {
  const isMobile = useMobileView();
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const params = { page, size: 5, search };
  const query = useListMateriasSinPrograma(deptId, params, { query: {
    enabled: !!deptId && ['ADMINISTRACION', 'SECRETARIA', 'DIRECCION_ADMINISTRATIVA', 'SYSTEM_ADMIN'].includes(rol),
    queryKey: [...getListMateriasSinProgramaQueryKey(deptId, params), { rol }],
  } });
  const materias = query.data?.content ?? [];
  const mensajeVacio = search ? 'No se encontraron materias con esa búsqueda.' : 'Todas las materias del departamento tienen un programa para el año actual.';

  const renderAcciones = (materia: (typeof materias)[number]) => <div className={`flex flex-wrap items-center gap-2 ${isMobile ? 'justify-end' : 'justify-center'}`}>
    {rol === 'ADMINISTRACION' && !!materia.id && <Button asChild variant="outline" size="sm" className="h-11 md:h-8">
      <Link href={`/programas/crear?materiaId=${materia.id}`} aria-label={`Crear programa de ${materia.nombre}`}>
        <Plus size={16} />Crear programa
      </Link>
    </Button>}
    <Button asChild variant="outline" size="sm" className="h-11 md:h-8">
      <Link href={`/materias/${materia.id}`} aria-label={`Ver materia ${materia.nombre}`}>
        <Eye size={16} />{isMobile && 'Ver'}
      </Link>
    </Button>
  </div>;

  return <Card className="mb-6 mt-6 min-w-0">
    <CardHeader className="min-w-0 px-3 md:px-6"><CardTitle className="break-words leading-snug">Materias sin programa en el año actual</CardTitle></CardHeader>
    <CardContent className="min-w-0 px-3 md:px-6">
      <div className="relative mb-4">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <Input aria-label="Buscar materias sin programa" placeholder="Buscar por nombre o código..."
          value={search} className="pl-10" onChange={event => { setSearch(event.target.value); setPage(0); }} />
      </div>
      <RefreshIndicator active={query.isFetching && query.data !== undefined} text="Actualizando materias..." />
      {query.isLoading ? <MissingProgramsSkeleton role={rol} label="Cargando materias..." rows={3} />
        : query.isError ? <div role="alert" className="flex flex-col items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-4 text-destructive md:flex-row md:items-center">
          <AlertCircle size={20} className="shrink-0" /><p>No se pudieron cargar las materias sin programa.</p>
          <Button variant="outline" onClick={() => query.refetch()}>Reintentar</Button>
        </div>
        : <>
          {isMobile ? materias.length ? <div className="grid min-w-0 gap-3" role="region" aria-label="Materias sin programa">
            {materias.map(materia => <article key={materia.id} aria-label={materia.nombre}
              className="min-w-0 space-y-3 rounded-xl border border-border bg-background p-3 shadow-sm [overflow-wrap:anywhere]">
              <header>
                <h3 className="font-semibold leading-snug text-foreground">{materia.nombre}</h3>
                <p className="text-xs text-muted-foreground">{materia.codigo}</p>
              </header>
              <dl className="text-sm"><dt className="text-xs text-muted-foreground">Área</dt><dd>{materia.area}</dd></dl>
              <footer className="min-w-0 border-t border-border pt-3">{renderAcciones(materia)}</footer>
            </article>)}
          </div> : <p className="rounded-xl border p-4 text-center text-sm text-muted-foreground">{mensajeVacio}</p>
          : <div className="overflow-x-auto border rounded-xl shadow-sm">
            <table className="w-full text-sm border-collapse">
              <thead className="bg-primary text-primary-foreground"><tr>
                <th scope="col" className="px-3 py-2 text-left font-semibold">Materia</th>
                <th scope="col" className="px-3 py-2 text-left font-semibold">Código</th>
                <th scope="col" className="px-3 py-2 text-left font-semibold">Área</th>
                <th scope="col" className="px-3 py-2 text-center font-semibold">Acciones</th>
              </tr></thead>
              <tbody className="divide-y">
                {materias.length ? materias.map(materia => <tr key={materia.id} className="hover:bg-muted/30 transition-colors">
                  <td className="px-3 py-2 font-medium">{materia.nombre}</td>
                  <td className="px-3 py-2 text-muted-foreground">{materia.codigo}</td>
                  <td className="px-3 py-2 text-muted-foreground">{materia.area}</td>
                  <td className="px-3 py-2 text-center">{renderAcciones(materia)}</td>
                </tr>) : <tr><td colSpan={4} className="px-6 py-8 text-center text-muted-foreground">
                  {mensajeVacio}
                </td></tr>}
              </tbody>
            </table>
          </div>}
          <PageNavigation page={page} pageSize={5} totalPages={query.data?.totalPages ?? 0}
            totalElements={query.data?.totalElements ?? 0} onPageChange={setPage} itemLabel="materias" />
        </>}
    </CardContent>
  </Card>;
}
