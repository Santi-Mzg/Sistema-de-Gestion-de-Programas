import type { ReactNode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardStats as AdministrationStats } from '@/components/ui/cardsStatsAdmin';
import { DashboardStats as TeacherStats } from '@/components/ui/cardsStatsDocente';
import { DashboardStats as SecretaryStats } from '@/components/ui/cardsStatsSecretaria';
import { DashboardStats as DirectionStats } from '@/components/ui/cardsStatsDirAdmin';
import { DashboardStats as AreaStats } from '@/components/ui/cardsStatsCoordArea';
import { DashboardStats as CurriculumStats } from '@/components/ui/cardsStatsCoord';
import { DashboardSkeleton } from '@/components/ui/loading-skeletons';

// El dibujo interno de Recharts no interviene en la distribución de las tarjetas.
vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  PieChart: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Pie: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Cell: () => null,
  Tooltip: () => null,
}));
afterEach(cleanup);

describe('resumen de cada panel', () => {
  it.each([
    { role: 'ADMINISTRACION', summary: <AdministrationStats stats={{}} /> },
    { role: 'DOCENTE', summary: <TeacherStats stats={{}} /> },
    { role: 'SECRETARIA', summary: <SecretaryStats stats={{}} /> },
    { role: 'DIRECCION_ADMINISTRATIVA', summary: <DirectionStats stats={{}} /> },
    { role: 'SYSTEM_ADMIN', summary: <DirectionStats stats={{}} /> },
    { role: 'COORDINADOR_AREA', summary: <AreaStats stats={{}} /> },
    { role: 'COORDINACION_COMISION_CURRICULAR', summary: <CurriculumStats stats={{}} /> },
  ])('conserva las tarjetas, columnas y espacio del gráfico de $role', ({ role, summary }) => {
    const loaded = render(summary);
    const skeleton = render(<DashboardSkeleton role={role} />);
    const grid = loaded.container.firstElementChild!;
    const placeholder = skeleton.container.querySelector('[data-slot="dashboard-summary-skeleton"]')!;
    expect(placeholder.children).toHaveLength(grid.children.length);
    expect(Array.from(placeholder.classList).find(name => name.startsWith('lg:grid-cols-'))).toBe(Array.from(grid.classList).find(name => name.startsWith('lg:grid-cols-')));
    expect(placeholder.querySelectorAll('[class~="h-[150px]"]')).toHaveLength(grid.querySelectorAll('[class~="h-[150px]"]').length);
  });
});
