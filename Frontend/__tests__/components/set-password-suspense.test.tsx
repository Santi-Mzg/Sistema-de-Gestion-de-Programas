import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SetPasswordPage from '@/app/(auth)/set-password/page';

const state = vi.hoisted(() => ({ query: 'token=token-sintetico', ready: true, pending: null as Promise<void> | null, success: false, setPassword: vi.fn() }));
vi.mock('next/navigation', () => ({
  useSearchParams: () => {
    if (!state.ready) throw state.pending;
    return new URLSearchParams(state.query);
  },
}));
vi.mock('@/hooks/use-set-password', () => ({ useSetPasswordFlow: () => ({ setPassword: state.setPassword, success: state.success }) }));
vi.mock('@/components/modals/about-dialog', () => ({ AboutDialog: () => null }));

beforeEach(() => { state.query = 'token=token-sintetico'; state.ready = true; state.pending = null; state.success = false; state.setPassword.mockReset(); });
afterEach(cleanup);

describe('parámetros de URL en establecer contraseña', () => {
  it('muestra el fallback mientras se resuelven los parámetros y después presenta el formulario', async () => {
    let resolve!: () => void;
    state.ready = false;
    state.pending = new Promise<void>(done => { resolve = done; });
    render(<SetPasswordPage />);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando formulario...');
    expect(screen.queryByText('Enlace invalido')).not.toBeInTheDocument();
    expect(state.setPassword).not.toHaveBeenCalled();

    await act(async () => { state.ready = true; resolve(); await state.pending; });
    expect(screen.getByLabelText('Nueva contraseña')).toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });

  it('sin token conserva el aviso de enlace inválido sin enviar solicitudes', () => {
    state.query = '';
    render(<SetPasswordPage />);
    expect(screen.getByText('Enlace invalido')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Volver al inicio' })).toHaveAttribute('href', '/login');
    expect(state.setPassword).not.toHaveBeenCalled();
  });

  it('conserva el token al enviar y el estado pendiente hasta confirmar el resultado', async () => {
    let resolve!: () => void;
    state.setPassword.mockReturnValue(new Promise<void>(done => { resolve = done; }));
    render(<SetPasswordPage />);
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Nueva contraseña'), 'ClaveSintetica1!');
    await user.type(screen.getByLabelText('Confirmar contraseña'), 'ClaveSintetica1!');
    await user.click(screen.getByRole('button', { name: 'Establecer contraseña' }));
    expect(state.setPassword).toHaveBeenCalledOnce();
    expect(state.setPassword).toHaveBeenCalledWith({ token: 'token-sintetico', password: 'ClaveSintetica1!' });
    expect(screen.getByRole('button', { name: 'Estableciendo...' })).toBeDisabled();

    await act(async () => { state.success = true; resolve(); });
    await waitFor(() => expect(screen.getByText('Contraseña establecida')).toBeInTheDocument());
  });
});
