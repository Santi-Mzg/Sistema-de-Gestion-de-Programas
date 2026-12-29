import React from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import DepartamentoPage from '@/app/(dashboard)/departamentos/[id]/page';
import AreaPage from '@/app/(dashboard)/areas/[id]/page';
import MateriaPage from '@/app/(dashboard)/materias/[id]/page';
import CarreraPage from '@/app/(dashboard)/carreras/[id]/page';
import { DepartamentoForm } from '@/components/forms/departamento-form';
import { AreaForm } from '@/components/forms/area-form';
import { MateriaForm } from '@/components/forms/materia-form';
import { CarreraForm } from '@/components/forms/carrera-form';
import { customInstance } from '@/app/api/custom-instance';
import { getGetDepartamentoQueryKey, getGetAreaQueryKey, getGetMateriaQueryKey, getGetCarreraQueryKey } from '@/app/api/generated/client';
import { UserSelectorDialog } from '@/components/modals/user-selector-dialog';

const state = vi.hoisted(() => ({ rol: 'SYSTEM_ADMIN', toast: vi.fn(), error: undefined as unknown, pending: undefined as Promise<unknown> | undefined, planes: [] as { id: number; anio: string; version: number }[] }));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: { departamentoId: 3, departamentoNombre: 'Departamento' } }) }));
vi.mock('@/context/role-context', () => ({ useRole: () => ({ activeRole: state.rol }) }));
vi.mock('@/context/header-context', () => ({ useHeader: () => ({ setHeader: vi.fn() }) }));
vi.mock('next/navigation', () => ({ useParams: () => ({ id: '5' }), useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }));
vi.mock('@/hooks/use-toast', () => ({ toast: state.toast, useToast: () => ({ toast: state.toast }) }));
vi.mock('@/app/api/custom-instance', () => ({ customInstance: vi.fn() }));

let client: QueryClient;
const request = vi.mocked(customInstance);
const departamento = { id: 5, nombre: 'Departamento', email: 'contacto@example.test', direccion: '', telefono: '', sitioWeb: '' };
const area = { id: 5, nombre: 'Área 1', departamentoId: 3 };
const materia = { id: 5, nombre: 'Materia 1', codigo: 'MAT-01', area: 'Área común', areaId: 9, departamento: 'Departamento' };
const carrera = { id: 5, nombre: 'Carrera 1', duracion: '10', planes: [] };
const mutations = () => request.mock.calls.filter(([c]) => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(c.method ?? ''));
beforeEach(() => {
  state.rol = 'SYSTEM_ADMIN'; state.error = undefined; state.pending = undefined;
  state.planes = [];
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  HTMLElement.prototype.scrollIntoView = vi.fn();
  HTMLElement.prototype.hasPointerCapture = () => false;
  HTMLElement.prototype.setPointerCapture = vi.fn();
  HTMLElement.prototype.releasePointerCapture = vi.fn();
  request.mockImplementation(async config => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(config.method ?? '')) {
      if (state.error) throw state.error;
      if (state.pending) return await state.pending as never;
      return { id: 5, ...config.data } as never;
    }
    if (config.url?.endsWith('/candidatos-coordinacion')) return [] as never;
    if (config.url === '/api/departamentos/5') return departamento as never;
    if (config.url === '/api/areas/5') return area as never;
    if (config.url === '/api/materias/5') return materia as never;
    if (config.url === '/api/carreras/5') return { ...carrera, planes: state.planes } as never;
    if (config.url?.endsWith('/areas')) return { content: [{ id: 2, nombre: 'Área común' }, { id: 9, nombre: 'Área común' }] } as never;
    return { content: [] } as never;
  });
});
afterEach(() => { cleanup(); client.clear(); vi.clearAllMocks(); });
function mostrar(node: React.ReactNode) { return render(<QueryClientProvider client={client}>{node}</QueryClientProvider>); }

describe.each([
  { nombre: 'Departamento', Page: DepartamentoPage, key: () => getGetDepartamentoQueryKey(5), source: departamento },
  { nombre: 'Área', Page: AreaPage, key: () => getGetAreaQueryKey(5), source: area },
  { nombre: 'Materia', Page: MateriaPage, key: () => getGetMateriaQueryKey(5), source: materia },
  { nombre: 'Carrera', Page: CarreraPage, key: () => getGetCarreraQueryKey(5), source: carrera },
])('$nombre: edición', ({ Page, key, source }) => {
  it('exige cambios válidos y vuelve a deshabilitar Guardar al restaurar el original', async () => {
    mostrar(<Page />);
    const guardar = await screen.findByRole('button', { name: /^Guardar/ });
    const campo = screen.getByRole('textbox', { name: /^Nombre/ });
    expect(guardar).toBeDisabled();
    fireEvent.change(campo, { target: { value: 'Nombre nuevo' } });
    expect(guardar).toBeEnabled();
    fireEvent.change(campo, { target: { value: source.nombre } });
    expect(guardar).toBeDisabled();
    fireEvent.submit(campo.closest('form')!);
    expect(mutations()).toHaveLength(0);
  });
  it.each(['', '   '])('rechaza un nombre vacío (%j) y muestra el motivo en el campo', async value => {
    mostrar(<Page />); await screen.findByRole('button', { name: /^Guardar/ });
    const campo = screen.getByRole('textbox', { name: /^Nombre/ });
    fireEvent.change(campo, { target: { value } }); fireEvent.blur(campo);
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(campo).toHaveAccessibleDescription();
    fireEvent.submit(campo.closest('form')!);
    expect(mutations()).toHaveLength(0);
  });
  it('una actualización de fondo conserva la edición local', async () => {
    mostrar(<Page />); await screen.findByRole('button', { name: /^Guardar/ });
    const campo = screen.getByRole('textbox', { name: /^Nombre/ });
    fireEvent.change(campo, { target: { value: 'Edición local' } });
    act(() => client.setQueryData(key(), { ...source, nombre: 'Actualización del servidor' }));
    await waitFor(() => expect(campo).toHaveValue('Edición local'));
    expect(screen.getByRole('button', { name: /^Guardar/ })).toBeEnabled();
  });
  it('bloquea controles durante el envío y conserva los datos y el error al fallar', async () => {
    let fallar!: (error: unknown) => void;
    state.pending = new Promise((_resolve, reject) => { fallar = reject; });
    mostrar(<Page />); await screen.findByRole('button', { name: /^Guardar/ });
    const campo = screen.getByRole('textbox', { name: /^Nombre/ });
    fireEvent.change(campo, { target: { value: 'Edición local' } });
    fireEvent.submit(campo.closest('form')!);
    await waitFor(() => expect(campo).toBeDisabled());
    fireEvent.submit(campo.closest('form')!);
    expect(mutations()).toHaveLength(1);
    act(() => fallar({ isAxiosError: true, response: { status: 422, data: { errors: { nombre: 'Revise este nombre' } } } }));
    await waitFor(() => expect(campo).toHaveAccessibleDescription('Revise este nombre'));
    expect(campo).toHaveValue('Edición local');
    expect(state.toast).not.toHaveBeenCalled();
  });
});

describe('validaciones específicas y selección persistida', () => {
  it('explica el bloqueo de un plan vinculado a programas y mantiene la confirmación', async () => {
    state.planes = [{ id: 8, anio: '2020', version: 1 }];
    state.error = { isAxiosError: true, response: { status: 400, data: { errors: { Error: 'No se puede eliminar el plan porque está vinculado a programas.' } } } };
    const user = userEvent.setup(); mostrar(<CarreraPage />);
    await user.click(await screen.findByRole('button', { name: 'Eliminar' }));
    const dialogo = screen.getByRole('dialog');
    expect(dialogo).toHaveTextContent('Solo se puede eliminar un plan sin bloques de programas ni decisiones de comisión asociadas');
    expect(dialogo).not.toHaveTextContent('puede eliminar programas');
    await user.click(within(dialogo).getByRole('button', { name: 'Eliminar plan' }));
    await waitFor(() => expect(state.toast).toHaveBeenCalledWith(expect.objectContaining({ description: 'No se puede eliminar el plan porque está vinculado a programas.', variant: 'destructive' })));
    expect(dialogo).toBeInTheDocument();
    expect(within(dialogo).getByRole('button', { name: 'Eliminar plan' })).toBeEnabled();
    expect(mutations()).toHaveLength(1);
  });
  it.each(['', 'sin-arroba', 'ana@example'])('Departamento rechaza el email %j', async value => {
    mostrar(<DepartamentoPage />); await screen.findByRole('button', { name: /^Guardar/ });
    const campo = screen.getByLabelText('Email');
    fireEvent.change(campo, { target: { value } }); fireEvent.blur(campo);
    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: /^Guardar/ })).toBeDisabled();
  });
  it('Materia conserva el identificador del área aunque existan nombres repetidos', async () => {
    mostrar(<MateriaPage />); await screen.findByRole('button', { name: /^Guardar/ });
    expect(screen.getByRole('combobox')).toHaveValue('9');
    const nombre = screen.getByRole('textbox', { name: /^Nombre/ });
    fireEvent.change(nombre, { target: { value: 'Materia editada' } }); fireEvent.submit(nombre.closest('form')!);
    await waitFor(() => expect(mutations()).toHaveLength(1));
    expect(mutations()[0][0].data).toMatchObject({ areaId: 9 });
  });
  it('Materia no permite vaciar el código', async () => {
    mostrar(<MateriaPage />); await screen.findByRole('button', { name: /^Guardar/ });
    const campo = screen.getByLabelText('Código'); fireEvent.change(campo, { target: { value: '' } }); fireEvent.blur(campo);
    expect(campo).toHaveAttribute('aria-invalid', 'true'); expect(screen.getByRole('button', { name: /^Guardar/ })).toBeDisabled();
  });
  it.each(['', 'texto', '1.5', '0', '-1'])('Carrera rechaza duración %j', async value => {
    mostrar(<CarreraPage />); await screen.findByRole('button', { name: /^Guardar/ });
    const campo = screen.getByRole('textbox', { name: /Duración/ });
    fireEvent.change(campo, { target: { value } }); fireEvent.blur(campo);
    expect(campo).toHaveAttribute('aria-invalid', 'true'); expect(screen.getByRole('button', { name: /^Guardar/ })).toBeDisabled();
  });
  it('Crear plan crea el plan y no modifica la carrera; rechaza versiones decimales', async () => {
    const user = userEvent.setup(); mostrar(<CarreraPage />);
    await user.click(await screen.findByRole('button', { name: 'Nuevo plan' }));
    await user.click(screen.getByRole('combobox'));
    await user.click(await screen.findByRole('option', { name: '2020' }));
    const version = screen.getByLabelText('Versión *');
    fireEvent.change(version, { target: { value: '1.5' } }); fireEvent.blur(version);
    expect(screen.getByRole('button', { name: 'Crear plan' })).toBeDisabled();
    fireEvent.change(version, { target: { value: '2' } });
    await user.click(screen.getByRole('button', { name: 'Crear plan' }));
    await waitFor(() => expect(mutations()).toHaveLength(1));
    expect(mutations()[0][0]).toMatchObject({ url: '/api/carreras/5/planes', method: 'POST', data: { anio: '2020', version: 2 } });
  });
});

describe('creaciones: validación previa al envío', () => {
  it('Departamento conserva la carga ante un error de email y permite corregirlo y reintentar', async () => {
    mostrar(<DepartamentoForm />);
    const nombre = screen.getByLabelText('Nombre del departamento *');
    const email = screen.getByLabelText('Email *');
    fireEvent.change(nombre, { target: { value: 'Departamento nuevo' } });
    fireEvent.change(email, { target: { value: 'nuevo@example.test' } });
    state.error = { isAxiosError: true, response: { status: 409, data: { errors: { email: 'Ese email ya está registrado' } } } };
    fireEvent.submit(email.closest('form')!);
    await waitFor(() => expect(email).toHaveAccessibleDescription('Ese email ya está registrado'));
    expect(nombre).toHaveValue('Departamento nuevo');
    state.error = undefined;
    fireEvent.change(email, { target: { value: 'otro@example.test' } }); fireEvent.blur(email);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Crear' })).toBeEnabled());
    fireEvent.submit(email.closest('form')!);
    await waitFor(() => expect(mutations()).toHaveLength(2));
    expect(mutations()[1][0].data).toMatchObject({ nombre: 'Departamento nuevo', email: 'otro@example.test' });
  });
  it('Área recorta espacios y conserva los números del nombre al crear', async () => {
    mostrar(<AreaForm />);
    const nombre = screen.getByLabelText('Nombre del área *');
    fireEvent.change(nombre, { target: { value: '  Área 2  ' } });
    fireEvent.submit(nombre.closest('form')!);
    await waitFor(() => expect(mutations()).toHaveLength(1));
    expect(mutations()[0][0].data).toEqual({ nombre: 'Área 2' });
  });
  it.each([DepartamentoForm, AreaForm, MateriaForm, CarreraForm])('no envía campos incompletos y muestra errores en el formulario', async Form => {
    mostrar(<Form />);
    const crear = await screen.findByRole('button', { name: 'Crear' });
    expect(crear).toBeDisabled(); fireEvent.submit(crear.closest('form')!);
    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThan(0));
    expect(mutations()).toHaveLength(0);
  });
});

describe('selector de responsables', () => {
  it('conserva la selección y el diálogo al fallar; espera y bloquea mientras guarda', async () => {
    let rechazar!: () => void;
    const confirmar = vi.fn(() => new Promise<void>((_resolve, reject) => { rechazar = () => reject(new Error('simulado')); }));
    const cerrar = vi.fn(); const user = userEvent.setup();
    mostrar(<UserSelectorDialog open onOpenChange={cerrar} onConfirm={confirmar} title="Asignación" description="Elija un responsable" availableUsers={[{ id: 8, nombre: 'Ana', apellido: 'Prueba', legajo: '100' }]} />);
    await user.click(screen.getByRole('button', { name: /Ana Prueba/ }));
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDisabled(); expect(cerrar).not.toHaveBeenCalled();
    act(() => rechazar());
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirmar' })).toBeEnabled());
    expect(screen.getByRole('dialog')).toBeInTheDocument(); expect(cerrar).not.toHaveBeenCalled();
  });
});
