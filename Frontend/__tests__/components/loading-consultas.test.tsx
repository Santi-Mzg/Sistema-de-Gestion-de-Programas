import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Programas from '@/app/(dashboard)/programas/(listado)/page';
import { customInstance } from '@/app/api/custom-instance';

vi.mock('@/context/role-context', () => ({ useRole: () => ({ activeRole: 'ADMINISTRACION' }) }));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: { departamentoId: 6 } }) }));
vi.mock('@/app/api/custom-instance', () => ({ customInstance: vi.fn() }));
vi.mock('@/components/pages/programas-list', () => ({ ProgramasList: () => <p>Listado de programas disponible</p> }));
vi.mock('@/components/pages/programas-list-coordinador', () => ({ ProgramasListCoordinador: () => <p>Listado de coordinación disponible</p> }));

let client: QueryClient;
const request = vi.mocked(customInstance);
const response = { content: [], totalPages: 0, totalElements: 0 };

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  request.mockReset();
});
afterEach(() => { cleanup(); client.clear(); });

function show() { return render(<QueryClientProvider client={client}><Programas /></QueryClientProvider>); }

describe('carga inicial y actualización de programas', () => {
  it('mantiene la búsqueda visible y muestra un skeleton hasta que llegan los datos', async () => {
    let resolve!: (value: typeof response) => void;
    const pending = new Promise<typeof response>(done => { resolve = done; });
    request.mockImplementation(config => (config.url?.endsWith('/anios')
      ? Promise.resolve([new Date().getFullYear()]) : pending) as never);
    show();
    expect(screen.getByRole('status')).toHaveTextContent('Cargando programas de');
    expect(screen.getByRole('textbox', { name: 'Buscar programas' })).toBeEnabled();
    expect(screen.queryByText('Listado de programas disponible')).not.toBeInTheDocument();
    await act(async () => { resolve(response); });
    expect(await screen.findByText('Listado de programas disponible')).toBeInTheDocument();
    expect(screen.queryByText(/Cargando programas de/)).not.toBeInTheDocument();
  });

  it('conserva el listado durante el refetch y anuncia solo la actualización', async () => {
    request.mockImplementation(async config => (config.url?.endsWith('/anios')
      ? [new Date().getFullYear()] : response) as never);
    show();
    await screen.findByText('Listado de programas disponible');
    let resolve!: (value: typeof response) => void;
    const pending = new Promise<typeof response>(done => { resolve = done; });
    request.mockImplementation(config => (config.url?.endsWith('/anios')
      ? Promise.resolve([new Date().getFullYear()]) : pending) as never);
    let refreshed!: Promise<void>;
    act(() => { refreshed = client.invalidateQueries({ predicate: query => String(query.queryKey[0]).endsWith('/programas') }); });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Actualizando programas...'));
    expect(screen.getByText('Listado de programas disponible')).toBeInTheDocument();
    expect(screen.queryByText(/Cargando programas de/)).not.toBeInTheDocument();
    await act(async () => { resolve(response); await refreshed; });
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
  });

  it('sustituye la carga por el error y su acción de reintento cuando falla la consulta', async () => {
    request.mockImplementation(config => (config.url?.endsWith('/anios')
      ? Promise.resolve([new Date().getFullYear()]) : Promise.reject(new Error('Fallo sintético'))) as never);
    show();
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron cargar los programas');
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeEnabled();
    expect(screen.queryByText('Listado de programas disponible')).not.toBeInTheDocument();
    expect(screen.queryByText(/Cargando programas de/)).not.toBeInTheDocument();
  });
});
