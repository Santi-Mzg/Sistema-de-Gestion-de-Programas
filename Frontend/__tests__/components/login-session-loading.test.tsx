import { useLayoutEffect, useState, type ReactNode } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from '@/app/(auth)/login/page';
import HomeLoading from '@/app/(dashboard)/(inicio)/loading';
import { SessionProvider } from '@/providers/session-provider';
import { getMeQueryKey } from '@/app/api/generated/client';
import { customInstance } from '@/app/api/custom-instance';
import type { UserResponseDTO } from '@/app/api/generated/model';

const router = vi.hoisted(() => ({ replace: vi.fn(), push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/app/api/custom-instance', () => ({ customInstance: vi.fn() }));
vi.mock('@/components/modals/about-dialog', () => ({ AboutDialog: () => null }));

const request = vi.mocked(customInstance);
const profile: UserResponseDTO = { id: 7, nombre: 'Usuario sintético', departamentos: [{ departamentoId: 6, departamentoNombre: 'Sintético', roles: ['SECRETARIA'] }] };
let client: QueryClient;

function SessionProviders({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}><SessionProvider>{children}</SessionProvider></QueryClientProvider>;
}

// Simula únicamente el cambio de pantalla; los proveedores y el flujo de login son reales.
function Screens() {
  const [home, setHome] = useState(false);
  useLayoutEffect(() => { router.replace.mockImplementation(() => setHome(true)); }, []);
  return home ? <HomeLoading /> : <LoginPage />;
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  localStorage.clear();
  vi.clearAllMocks();
  request.mockReset();
  request.mockRejectedValueOnce(new Error('Sin sesión sintética'));
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));
});
afterEach(() => { cleanup(); client.clear(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

async function fillLogin() {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Número de legajo'), '100');
  await user.type(screen.getByLabelText('Contraseña'), 'dato-sintetico');
  await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

describe('login y primera carga del panel', () => {
  it('mantiene el botón pendiente hasta /me y pasa al skeleton del rol sin un spinner de contexto', async () => {
    let resolveProfile!: (value: UserResponseDTO) => void;
    const pending = new Promise<UserResponseDTO>(resolve => { resolveProfile = resolve; });
    const view = render(<Screens />, { wrapper: SessionProviders });
    await waitFor(() => expect(client.getQueryState(getMeQueryKey())?.status).toBe('error'));
    request.mockReturnValueOnce(Object.assign(pending, { cancel: vi.fn() }));

    await fillLogin();
    await waitFor(() => expect(request).toHaveBeenCalledTimes(2));
    expect(screen.getByRole('button', { name: 'Iniciando sesión...' })).toBeDisabled();
    expect(screen.getByLabelText('Número de legajo')).toBeDisabled();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(router.replace).not.toHaveBeenCalled();

    await act(async () => { resolveProfile(profile); });
    await waitFor(() => expect(view.container.querySelector('[data-layout="panel-SECRETARIA"]')).toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('Cargando panel...');
    expect(screen.queryByText('Cargando página...')).not.toBeInTheDocument();
    expect(router.replace).toHaveBeenCalledOnce();
    expect(router.replace).toHaveBeenCalledWith('/');
    expect(router.push).not.toHaveBeenCalled();
    expect(request).toHaveBeenCalledTimes(2);
  });

  it('si falla /me conserva el formulario, informa el error y permite reintentar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<LoginPage />, { wrapper: SessionProviders });
    await waitFor(() => expect(client.getQueryState(getMeQueryKey())?.status).toBe('error'));
    request.mockRejectedValueOnce(new Error('Fallo sintético de perfil'));

    await fillLogin();
    await waitFor(() => expect(screen.getByText('Error al iniciar sesión')).toBeInTheDocument());
    expect(screen.getByText('No se pudo completar el inicio de sesión')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciar sesión' })).toBeEnabled();
    expect(router.replace).not.toHaveBeenCalled();

    request.mockResolvedValueOnce(profile);
    await userEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
    await waitFor(() => expect(router.replace).toHaveBeenCalledOnce());
    expect(screen.queryByText('Error al iniciar sesión')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Iniciando sesión...' })).toBeDisabled();
  });
});
