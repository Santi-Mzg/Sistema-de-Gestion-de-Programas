import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserResponseDTO, UsuarioDepartamentoDTO } from '@/app/api/generated/model';
import MainUserPage from '@/app/(dashboard)/mi-perfil/page';
import EditUserPage from '@/app/(dashboard)/usuarios/[id]/page';
import { getMeQueryKey } from '@/app/api/generated/client';
import { toast } from '@/hooks/use-toast';

const estado = vi.hoisted(() => ({
  departamento: null as UsuarioDepartamentoDTO | null,
  usuario: undefined as UserResponseDTO | undefined,
  consultar: vi.fn(), guardar: vi.fn(), setHeader: vi.fn(),
  pendiente: false,
  alGuardar: undefined as ((usuario: UserResponseDTO) => void) | undefined,
  alFallar: undefined as ((error: unknown) => void) | undefined,
}));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: estado.departamento }) }));
vi.mock('@/context/auth-context', () => ({ useAuth: () => ({ user: estado.usuario }) }));
vi.mock('@/context/role-context', () => ({ useRole: () => ({ activeRole: 'DOCENTE' }) }));
vi.mock('@/context/header-context', () => ({ useHeader: () => ({ setHeader: estado.setHeader }) }));
vi.mock('next/navigation', () => ({ useParams: () => ({ id: '7' }), useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));
vi.mock('@/app/api/generated/client', async importOriginal => ({
  ...await importOriginal<typeof import('@/app/api/generated/client')>(),
  useGetUserById: (...args: unknown[]) => {
    estado.consultar(...args);
    return { data: estado.usuario, isLoading: !estado.usuario };
  },
  useUpdateUser: (options: { mutation?: { onSuccess?: (usuario: UserResponseDTO) => void; onError?: (error: unknown) => void } } = {}) => {
    estado.alGuardar = options.mutation?.onSuccess;
    estado.alFallar = options.mutation?.onError;
    return { mutate: estado.guardar, isPending: estado.pendiente };
  },
}));

let client: QueryClient;
beforeEach(() => {
  client = new QueryClient();
  estado.departamento = null;
  estado.pendiente = false;
  estado.alGuardar = undefined;
  estado.alFallar = undefined;
  estado.usuario = {
    id: 7, nombre: 'Ana', apellido: 'Prueba', legajo: '0007',
    departamentos: [{ departamentoId: 3, email: 'usuario@example.test' }],
  };
});
afterEach(() => { cleanup(); client.clear(); vi.clearAllMocks(); });

describe.each([
  ['mi perfil', MainUserPage],
  ['edición de usuario', EditUserPage],
] as const)('%s: carga y edición', (_nombre, Pagina) => {
  const vista = () => <QueryClientProvider client={client}><Pagina /></QueryClientProvider>;

  it.each([
    [{ isAxiosError: true, response: { data: { errors: { otroCampo: 'Detalle' }, message: 'Resumen original', detail: 'Transporte' } } }, 'Resumen original'],
    [{ isAxiosError: true, response: { data: { errors: { Error: 'Error original' }, message: 'Resumen' } } }, 'Error original'],
    [{ isAxiosError: true }, 'Ocurrió un error inesperado'],
    [new Error('Mensaje local'), 'Mensaje local'],
  ])('conserva la prioridad del mensaje de error (%#)', (error, mensaje) => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    render(vista());
    act(() => estado.alFallar?.(error));
    expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: mensaje, variant: 'destructive' }));
  });

  it('espera el departamento, luego permite editar y conserva los cambios al renderizar de nuevo', () => {
    const pagina = render(vista());
    expect(screen.getByText('Cargando departamento...')).toBeInTheDocument();
    expect(estado.consultar).not.toHaveBeenCalled();
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    pagina.rerender(vista());
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Ana');
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Nombre editado' } });
    pagina.rerender(vista());
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Nombre editado');
    estado.usuario = { ...estado.usuario, nombre: 'Ana actualizada' };
    pagina.rerender(vista());
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Nombre editado');
    estado.departamento = null;
    pagina.rerender(vista());
    expect(screen.getByText('Cargando departamento...')).toBeInTheDocument();
  });

  it('carga los datos cuando el usuario llega después del departamento', () => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    const usuario = estado.usuario;
    estado.usuario = undefined;
    const pagina = render(vista());
    expect(screen.queryByLabelText('Nombre *')).not.toBeInTheDocument();
    estado.usuario = usuario;
    pagina.rerender(vista());
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Ana');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('solo habilita guardar mientras los datos difieran de los originales', () => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    render(vista());
    const guardar = screen.getByRole('button', { name: 'Guardar cambios' });
    expect(guardar).toBeDisabled();
    fireEvent.submit(guardar.closest('form')!);
    expect(estado.guardar).not.toHaveBeenCalled();
    for (const [label, original, editado] of [
      ['Nombre *', 'Ana', 'Ana editada'],
      ['Apellido *', 'Prueba', 'Apellido editado'],
      ['Legajo *', '0007', '101'],
      ['Email departamental *', _nombre === 'mi perfil' ? 'perfil@example.test' : 'usuario@example.test', 'nuevo@example.test'],
    ]) {
      const campo = screen.getByLabelText(label);
      fireEvent.change(campo, { target: { value: editado } });
      expect(guardar).toBeEnabled();
      fireEvent.change(campo, { target: { value: original } });
      expect(guardar).toBeDisabled();
    }
  });

  it('envía los cambios sin contraseña cuando solo se editan datos', () => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    render(vista());
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Ana editada' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);
    expect(estado.guardar).toHaveBeenCalledOnce();
    const solicitud = estado.guardar.mock.calls[0][0];
    expect(solicitud).toMatchObject({ deptId: 3, id: 7, data: { nombre: 'Ana editada' } });
    expect(solicitud.data).not.toHaveProperty('password');
  });

  it('bloquea el envío mientras guarda y conserva la edición al fallar', () => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    const pagina = render(vista());
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Ana editada' } });
    estado.pendiente = true;
    pagina.rerender(vista());
    expect(screen.getByRole('button', { name: 'Guardando...' })).toBeDisabled();
    fireEvent.submit(screen.getByRole('button', { name: 'Guardando...' }).closest('form')!);
    expect(estado.guardar).not.toHaveBeenCalled();
    estado.pendiente = false;
    pagina.rerender(vista());
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Ana editada');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
  });

  it('cambiar de departamento descarta la edición anterior y comienza sin cambios', () => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    const pagina = render(vista());
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Edición del departamento anterior' } });
    estado.usuario!.departamentos!.push({ departamentoId: 4, email: 'otro@example.test' });
    estado.departamento = { departamentoId: 4, email: 'otro@example.test' };
    pagina.rerender(vista());
    expect(screen.getByLabelText('Nombre *')).toHaveValue('Ana');
    expect(screen.getByLabelText('Email departamental *')).toHaveValue('otro@example.test');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it.each([
    ['Nombre *', '', 'El nombre es requerido'],
    ['Nombre *', '   ', 'El nombre es requerido'],
    ['Nombre *', 'Ana2', 'El nombre solo debe contener letras y espacios'],
    ['Nombre *', 'Ana!', 'El nombre solo debe contener letras y espacios'],
    ['Apellido *', '', 'El apellido es requerido'],
    ['Apellido *', '  ', 'El apellido es requerido'],
    ['Apellido *', 'Prueba2', 'El apellido solo debe contener letras y espacios'],
    ['Apellido *', 'Prueba-', 'El apellido solo debe contener letras y espacios'],
    ['Legajo *', '', 'El legajo es requerido'],
    ['Legajo *', '  ', 'El legajo es requerido'],
    ['Legajo *', '12a', 'El legajo solo debe contener números'],
    ['Legajo *', '1.2', 'El legajo solo debe contener números'],
    ['Email departamental *', '', 'El correo electrónico es requerido'],
    ['Email departamental *', '  ', 'El correo electrónico es requerido'],
    ['Email departamental *', 'sin-arroba', 'Ingresa un correo electrónico válido'],
    ['Email departamental *', 'ana@', 'Ingresa un correo electrónico válido'],
    ['Email departamental *', 'ana@example', 'Ingresa un correo electrónico válido'],
    ['Email departamental *', 'ana..prueba@example.test', 'Ingresa un correo electrónico válido'],
  ])('rechaza %s = %j y explica el error junto al campo', (label, valor, mensaje) => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    render(vista());
    const campo = screen.getByLabelText(label);
    fireEvent.change(campo, { target: { value: valor } });
    fireEvent.blur(campo);
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(campo).toHaveAccessibleDescription(mensaje);
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    fireEvent.submit(campo.closest('form')!);
    expect(estado.guardar).not.toHaveBeenCalled();
  });

  it('acepta tildes, ñ y nombres compuestos, limpia extremos y conserva ceros del legajo', () => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    render(vista());
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: '  María José  ' } });
    fireEvent.change(screen.getByLabelText('Apellido *'), { target: { value: '  Muñoz del Río ' } });
    fireEvent.change(screen.getByLabelText('Legajo *'), { target: { value: '00123' } });
    fireEvent.submit(screen.getByLabelText('Nombre *').closest('form')!);
    expect(estado.guardar).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({
      nombre: 'María José', apellido: 'Muñoz del Río', legajo: '00123',
    }) }));
  });

  it('no habilita guardar por agregar espacios en los extremos', () => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    render(vista());
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: ' Ana ' } });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('muestra el error de email del backend en el campo y permite corregirlo', () => {
    estado.departamento = { departamentoId: 3, email: 'perfil@example.test' };
    render(vista());
    const campo = screen.getByLabelText('Email departamental *');
    act(() => estado.alFallar?.({ isAxiosError: true, response: { status: 422,
      data: { errors: { email: 'Revise el correo electrónico' } } } }));
    expect(campo).toHaveAccessibleDescription('Revise el correo electrónico');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    fireEvent.change(campo, { target: { value: 'nuevo@example.test' } });
    expect(campo).toHaveAttribute('aria-invalid', 'false');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
  });
});

describe('Mi perfil: nueva contraseña', () => {
  const vista = () => <QueryClientProvider client={client}><MainUserPage /></QueryClientProvider>;
  beforeEach(() => { estado.departamento = { departamentoId: 3, email: 'perfil@example.test' }; });

  it.each(['', '   ', '\t'])('ignora una contraseña vacía o de espacios al editar otros datos (%j)', password => {
    render(vista());
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: password } });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Ana editada' } });
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);
    expect(estado.guardar.mock.calls[0][0].data).not.toHaveProperty('password');
  });

  it.each([
    ['Ab1!xyz', 'longitud'], ['sintetica1!', 'mayúscula'], ['SINTETICA1!', 'minúscula'],
    ['Sintetica!!', 'número'], ['Sintetica12', 'carácter especial'],
  ])('impide guardar cuando falta %s (%s)', password => {
    render(vista());
    fireEvent.change(screen.getByLabelText('Nombre *'), { target: { value: 'Ana editada' } });
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: password } });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: password } });
    expect(screen.getByRole('list', { name: 'Requisitos de la nueva contraseña' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);
    expect(estado.guardar).not.toHaveBeenCalled();
  });

  it('exige confirmación y envía la contraseña válida exactamente como se escribió', () => {
    render(vista());
    const nueva = ' Sintetica123! ';
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: nueva } });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('Confirme la nueva contraseña');
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'otra' } });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent('no coinciden');
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: nueva } });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
    fireEvent.submit(screen.getByRole('button', { name: 'Guardar cambios' }).closest('form')!);
    expect(estado.guardar.mock.calls[0][0].data.password).toBe(nueva);
  });

  it('editar solo la confirmación no constituye un cambio', () => {
    render(vista());
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'Sintetica123!' } });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('limpiar la nueva contraseña vuelve a deshabilitar el guardado', () => {
    render(vista());
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'Sintetica123!' } });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'Sintetica123!' } });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: '' } });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
  });

  it('una actualización de fondo conserva la contraseña que se está editando y su confirmación', () => {
    const pagina = render(vista());
    fireEvent.change(screen.getByLabelText('Nueva contraseña'), { target: { value: 'Sintetica123!' } });
    fireEvent.change(screen.getByLabelText('Confirmar contraseña'), { target: { value: 'Sintetica123!' } });
    estado.usuario = { ...estado.usuario, nombre: 'Nombre actualizado' };
    pagina.rerender(vista());
    expect(screen.getByLabelText('Nueva contraseña')).toHaveValue('Sintetica123!');
    expect(screen.getByLabelText('Confirmar contraseña')).toHaveValue('Sintetica123!');
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
  });

  it('actualiza el perfil en caché después de un guardado exitoso', () => {
    render(vista());
    const actualizado = { ...estado.usuario, nombre: 'Ana editada' };
    act(() => estado.alGuardar?.(actualizado));
    expect(client.getQueryData(getMeQueryKey())).toEqual(actualizado);
  });
});
