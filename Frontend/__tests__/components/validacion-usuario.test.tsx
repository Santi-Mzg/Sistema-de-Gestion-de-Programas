import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UsuarioForm } from '@/components/forms/usuario-form';
import { Rol } from '@/app/api/generated/model';

const state = vi.hoisted(() => ({
  crear: vi.fn(), toast: vi.fn(),
  alFallar: undefined as ((error: unknown) => void) | undefined,
}));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: { departamentoId: 3 } }) }));
vi.mock('@/context/header-context', () => ({ useHeader: () => ({ setHeader: vi.fn() }) }));
vi.mock('@/hooks/use-toast', () => ({ toast: state.toast }));
vi.mock('@/app/api/generated/client', () => ({
  useCreateUser: (options: { mutation: { onError: (error: unknown) => void } }) => {
    state.alFallar = options.mutation.onError;
    return { mutate: state.crear, isPending: false };
  },
}));

let client: QueryClient;
beforeEach(() => { client = new QueryClient(); });
afterEach(() => { cleanup(); client.clear(); vi.clearAllMocks(); });

function formulario() {
  render(<QueryClientProvider client={client}><UsuarioForm /></QueryClientProvider>);
}

function completar() {
  for (const [label, value] of [
    ['Nombre *', 'María José'], ['Apellido *', 'Muñoz del Río'],
    ['Legajo *', '00123'], ['Email *', 'ana.prueba+uno@example.test'],
  ]) {
    const campo = screen.getByLabelText(label);
    fireEvent.change(campo, { target: { value } });
    fireEvent.blur(campo);
  }
  fireEvent.click(screen.getByLabelText('Docente'));
}

describe('creación de usuarios: validaciones y errores por campo', () => {
  it.each([
    ['Nombre *', '', 'El nombre es requerido'],
    ['Nombre *', '   ', 'El nombre es requerido'],
    ['Nombre *', 'Ana2', 'El nombre solo debe contener letras y espacios'],
    ['Apellido *', '', 'El apellido es requerido'],
    ['Apellido *', '   ', 'El apellido es requerido'],
    ['Apellido *', 'Prueba!', 'El apellido solo debe contener letras y espacios'],
    ['Legajo *', '', 'El legajo es requerido'],
    ['Legajo *', '12a', 'El legajo solo debe contener números'],
    ['Legajo *', '1.2', 'El legajo solo debe contener números'],
    ['Email *', '', 'El correo electrónico es requerido'],
    ['Email *', '  ', 'El correo electrónico es requerido'],
    ['Email *', 'ana@example', 'Ingresa un correo electrónico válido'],
    ['Email *', 'ana..prueba@example.test', 'Ingresa un correo electrónico válido'],
  ])('no envía %s = %j y muestra el motivo en el formulario', async (label, value, mensaje) => {
    formulario();
    completar();
    const campo = screen.getByLabelText(label);
    fireEvent.change(campo, { target: { value } });
    fireEvent.blur(campo);
    fireEvent.submit(campo.closest('form')!);
    await waitFor(() => expect(campo).toHaveAccessibleDescription(mensaje));
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: 'Crear' })).toBeDisabled();
    expect(state.crear).not.toHaveBeenCalled();
  });

  it('envía letras acentuadas, nombres compuestos y legajo con ceros iniciales', async () => {
    formulario();
    completar();
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: '  María José  ' } });
    fireEvent.submit(screen.getByLabelText('Nombre *').closest('form')!);
    await waitFor(() => expect(state.crear).toHaveBeenCalledWith({ deptId: 3, data: {
      nombre: 'María José', apellido: 'Muñoz del Río', legajo: '00123',
      email: 'ana.prueba+uno@example.test', roles: [Rol.DOCENTE],
    } }));
  });

  it('muestra el error de email del backend junto al campo y conserva la carga', async () => {
    formulario();
    completar();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear' })).toBeEnabled());
    act(() => state.alFallar?.({ isAxiosError: true, response: { status: 422,
      data: { errors: { email: 'Revise el correo electrónico' } } } }));
    const campo = screen.getByLabelText('Email *');
    expect(campo).toHaveAccessibleDescription('Revise el correo electrónico');
    expect(screen.getByLabelText('Apellido *')).toHaveValue('Muñoz del Río');
    expect(state.toast).not.toHaveBeenCalled();
    fireEvent.change(campo, { target: { value: 'otro@example.test' } });
    fireEvent.blur(campo);
    await waitFor(() => expect(campo).toHaveAttribute('aria-invalid', 'false'));
    expect(screen.getByRole('button', { name: 'Crear' })).toBeEnabled();
  });
});
