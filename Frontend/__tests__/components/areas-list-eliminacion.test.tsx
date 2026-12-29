import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AreasList } from '@/components/pages/areas-list';
import { customInstance } from '@/app/api/custom-instance';
import { toast } from '@/hooks/use-toast';
import {
  getGetAreaQueryKey, getListAreasDepartamentoQueryKey, getMeQueryKey,
  getMisAreasQueryKey, getListUsersDepartamentoQueryKey,
} from '@/app/api/generated/client';

const contexto = vi.hoisted(() => ({ mobile: false, setHeader: vi.fn() }));
vi.mock('@/context/role-context', () => ({ useRole: () => ({ activeRole: 'SECRETARIA' }) }));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: { departamentoId: 3 } }) }));
vi.mock('@/context/header-context', () => ({ useHeader: () => ({ setHeader: contexto.setHeader }) }));
vi.mock('@/hooks/use-mobile-view', () => ({ useMobileView: () => contexto.mobile }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/app/api/custom-instance', () => ({ customInstance: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));

let client: QueryClient;
const request = vi.mocked(customInstance);
const area = { id: 10, nombre: 'Área de prueba' };
const mensajeMaterias = 'No se puede eliminar el área porque tiene materias asignadas. Primero debe reasignar dichas materias a otras áreas.';

beforeEach(() => {
  contexto.mobile = false;
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  request.mockResolvedValue(undefined);
});
afterEach(() => { cleanup(); client.clear(); vi.resetAllMocks(); });

async function abrirConfirmacion() {
  render(<QueryClientProvider client={client}>
    <AreasList areas={[area]} page={0} pageSize={10} totalPages={1} totalElements={1} onPageChange={vi.fn()} />
  </QueryClientProvider>);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Eliminar' }));
  return { user, dialogo: screen.getByRole('dialog', { name: 'Confirmar eliminación' }) };
}

describe('eliminación de áreas', () => {
  it.each([false, true])('explica las restricciones y cancelar no elimina, con móvil=%s', async mobile => {
    contexto.mobile = mobile;
    const { user, dialogo } = await abrirConfirmacion();
    expect(dialogo).toHaveTextContent(area.nombre);
    expect(dialogo).toHaveTextContent('Solo se puede eliminar un área sin materias asignadas');
    expect(dialogo).toHaveTextContent('primero debe reasignarlas a otras áreas');
    expect(dialogo).toHaveTextContent('se le notificará la desasignación del área');
    expect(dialogo).not.toHaveTextContent('Se eliminarán todos los datos asociados');
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it.each(['éxito', 'error'] as const)('espera la respuesta, bloquea cierres y libera la carga tras %s', async resultado => {
    let resolver!: () => void;
    let rechazar!: (error: unknown) => void;
    request.mockImplementation(() => new Promise<void>((resolve, reject) => { resolver = resolve; rechazar = reject; }));
    const { user, dialogo } = await abrirConfirmacion();
    await user.click(within(dialogo).getByRole('button', { name: 'Eliminar área' }));
    expect(dialogo).toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: 'Eliminando...' })).toBeDisabled();
    expect(within(dialogo).getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    await user.keyboard('{Escape}');
    await user.click(within(dialogo).getByRole('button', { name: 'Close' }));
    expect(dialogo).toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);
    expect(toast).not.toHaveBeenCalled();
    await act(async () => {
      if (resultado === 'éxito') resolver();
      else rechazar({ isAxiosError: true, response: { status: 400, data: { errors: { Error: mensajeMaterias } } } });
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: resultado === 'éxito' ? 'success' : 'destructive' }));
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    const nuevaConfirmacion = screen.getByRole('dialog');
    expect(within(nuevaConfirmacion).getByRole('button', { name: 'Eliminar área' })).toBeEnabled();
    expect(within(nuevaConfirmacion).getByRole('button', { name: 'Cancelar' })).toBeEnabled();
    expect(within(nuevaConfirmacion).queryByRole('button', { name: 'Eliminando...' })).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('muestra el motivo del bloqueo, conserva el área y permite reintentar', async () => {
    request.mockRejectedValueOnce({ isAxiosError: true, response: { status: 400, data: { errors: { Error: mensajeMaterias } } } });
    const key = getGetAreaQueryKey(10);
    client.setQueryData(key, area);
    const { user, dialogo } = await abrirConfirmacion();
    await user.click(within(dialogo).getByRole('button', { name: 'Eliminar área' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: mensajeMaterias, variant: 'destructive' })));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(client.getQueryData(key)).toEqual(area);
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    const reintento = screen.getByRole('dialog');
    expect(reintento).toHaveTextContent(area.nombre);
    expect(within(reintento).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(reintento).getByRole('button', { name: 'Eliminar área' })).toBeEnabled();
    expect(within(reintento).getByRole('button', { name: 'Cancelar' })).toBeEnabled();
    expect(within(reintento).queryByRole('button', { name: 'Eliminando...' })).not.toBeInTheDocument();
    await user.click(within(reintento).getByRole('button', { name: 'Eliminar área' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(request).toHaveBeenCalledTimes(2);
    expect(request).toHaveBeenLastCalledWith(expect.objectContaining({ url: '/api/areas/10', method: 'DELETE' }));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ variant: 'success' }));
  });

  it('muestra el error de respaldo en un toast y permite cancelar y abrir otra confirmación', async () => {
    request.mockRejectedValueOnce({});
    const { user, dialogo } = await abrirConfirmacion();
    await user.click(within(dialogo).getByRole('button', { name: 'Eliminar área' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'No se pudo eliminar el área. Intente nuevamente.', variant: 'destructive' })));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Eliminar' }));
    const nuevaConfirmacion = screen.getByRole('dialog');
    expect(nuevaConfirmacion).toHaveTextContent(area.nombre);
    expect(within(nuevaConfirmacion).getByRole('button', { name: 'Cancelar' })).toBeEnabled();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await user.click(within(nuevaConfirmacion).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('tras el éxito refresca roles y asignaciones y retira el detalle del área eliminada', async () => {
    const consultas = [getListAreasDepartamentoQueryKey(3), getMeQueryKey(), getMisAreasQueryKey(3), getListUsersDepartamentoQueryKey(3)];
    for (const key of consultas) client.setQueryData(key, {});
    const detalle = getGetAreaQueryKey(10);
    const otroDepartamento = getListAreasDepartamentoQueryKey(4);
    client.setQueryData(detalle, area);
    client.setQueryData(otroDepartamento, {});
    const { user, dialogo } = await abrirConfirmacion();
    await user.click(within(dialogo).getByRole('button', { name: 'Eliminar área' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    for (const key of consultas) expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    expect(client.getQueryData(detalle)).toBeUndefined();
    expect(client.getQueryState(otroDepartamento)?.isInvalidated).toBe(false);
    expect(request).toHaveBeenCalledTimes(1);
  });
});
