import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdministracionDashboard } from '@/components/dashboards/administracion-dashboard';

const state = vi.hoisted(() => ({ summaryLoading: false, programsLoading: true, setHeader: vi.fn() }));
vi.mock('@/context/role-context', () => ({ useRole: () => ({ activeRole: 'ADMINISTRACION' }) }));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: { departamentoId: 6 } }) }));
vi.mock('@/context/auth-context', () => ({ useAuth: () => ({ user: { nombre: 'Usuario sintético' } }) }));
vi.mock('@/context/header-context', () => ({ useHeader: () => ({ setHeader: state.setHeader }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/app/api/generated/client', async original => ({
  ...await original<typeof import('@/app/api/generated/client')>(),
  useListProgramasPendientes: () => ({ isLoading: state.programsLoading, data: { content: [], totalPages: 0, totalElements: 0 } }),
  useGetDashboardResumen: () => ({ isLoading: state.summaryLoading, data: state.summaryLoading ? undefined : {} }),
}));
vi.mock('@/components/ui/cardsStatsAdmin', () => ({ DashboardStats: () => <p>Resumen cargado</p> }));
vi.mock('@/components/pages/programas-list-reduced', () => ({ ProgramasListReduced: () => <p>Listado cargado</p> }));
vi.mock('@/components/pages/materias-sin-programa-card', () => ({ MateriasSinProgramaCard: () => null }));
afterEach(() => { cleanup(); state.summaryLoading = false; state.programsLoading = true; });

describe('carga parcial del panel', () => {
  it('conserva las estadísticas mientras carga la lista y luego muestra los resultados', () => {
    const view = render(<AdministracionDashboard />);
    expect(screen.getByText('Resumen cargado')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando programas pendientes...');
    expect(screen.queryByText('Listado cargado')).not.toBeInTheDocument();
    state.programsLoading = false;
    view.rerender(<AdministracionDashboard />);
    expect(screen.getByText('Resumen cargado')).toBeInTheDocument();
    expect(screen.getByText('Listado cargado')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('utiliza el skeleton del panel durante la carga inicial del resumen', () => {
    state.summaryLoading = true;
    render(<AdministracionDashboard />);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando...');
    expect(screen.queryByText('Resumen cargado')).not.toBeInTheDocument();
  });
});
