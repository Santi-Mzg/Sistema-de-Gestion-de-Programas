import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { Rol, UserResponseDTO } from '@/app/api/generated/model';
import { DepartamentosList } from '@/components/pages/departamentos-list';
import { AreasList } from '@/components/pages/areas-list';
import { CarrerasList } from '@/components/pages/carreras-list';
import { MateriasList } from '@/components/pages/materias-list';
import { UsuariosList } from '@/components/pages/usuarios-list';
import { customInstance } from '@/app/api/custom-instance';
import { toast } from '@/hooks/use-toast';
import { EntityListSkeleton } from '@/components/ui/loading-skeletons';
import type { EntityKind } from '@/components/loading/list-skeletons';

const contexto = vi.hoisted(() => ({ rol: 'SYSTEM_ADMIN' as Rol | null, push: vi.fn(), header: { setHeader: vi.fn() } }));
vi.mock('@/context/role-context', () => ({ useRole: () => ({ activeRole: contexto.rol }) }));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: { departamentoId: 6 } }) }));
vi.mock('@/context/header-context', () => ({ useHeader: () => contexto.header }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: contexto.push }) }));
vi.mock('@/app/api/custom-instance', () => ({ customInstance: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));

const cambiarPagina = vi.fn();
const paginacion = { page: 1, pageSize: 10, totalPages: 3, totalElements: 25, onPageChange: cambiarPagina };
const departamento = { id: 5, nombre: 'Computación', direccion: 'Av. de prueba 100', telefono: '000000000', email: 'computacion@example.test', sitioWeb: 'https://universidad.example.test/computacion' };
const area = { id: 5, nombre: 'Algoritmos' };
const carrera = { id: 5, nombre: 'Ingeniería en Computación', duracion: '5 años' };
const materia = { id: 5, nombre: 'Sistemas Operativos', codigo: 'SO', area: 'Computación' };
const usuario: UserResponseDTO = { id: 5, apellido: 'Pérez', nombre: 'Ana', legajo: 'U-005', departamentos: [
  { departamentoId: 6, email: 'ana@example.test', roles: ['ADMINISTRACION', 'DOCENTE'] },
  { departamentoId: 7, email: 'otro-departamento@example.test', roles: ['SYSTEM_ADMIN'] },
] };
const gestion: Rol[] = ['ADMINISTRACION', 'SECRETARIA', 'DIRECCION_ADMINISTRATIVA', 'SYSTEM_ADMIN'];
const casos: {
  entidad: string; nombre: string; accion: string; ruta: string; urlDelete: string;
  permisos: Rol[]; accionParaTodos: boolean; paginada: boolean; crear: string; urlCrear: string;
  vista: (vacio?: boolean) => ReactNode;
}[] = [
  { entidad: 'departamentos', nombre: departamento.nombre, accion: 'Ver', ruta: '/departamentos/5', urlDelete: '/api/departamentos/5',
    permisos: ['SYSTEM_ADMIN'], accionParaTodos: true, paginada: false, crear: 'Crear departamento', urlCrear: '/departamentos/crear',
    vista: vacio => <DepartamentosList departamentos={vacio ? [] : [departamento]} /> },
  { entidad: 'áreas', nombre: area.nombre, accion: 'Editar', ruta: '/areas/5', urlDelete: '/api/areas/5',
    permisos: ['SECRETARIA', 'DIRECCION_ADMINISTRATIVA', 'SYSTEM_ADMIN'], accionParaTodos: false, paginada: true, crear: 'Crear área', urlCrear: '/areas/crear',
    vista: vacio => <AreasList areas={vacio ? [] : [area]} {...paginacion} totalElements={vacio ? 0 : 25} /> },
  { entidad: 'carreras', nombre: carrera.nombre, accion: 'Ver', ruta: '/carreras/5', urlDelete: '/api/carreras/5',
    permisos: gestion, accionParaTodos: true, paginada: true, crear: 'Crear carrera', urlCrear: '/carreras/crear',
    vista: vacio => <CarrerasList carreras={vacio ? [] : [carrera]} {...paginacion} totalElements={vacio ? 0 : 25} /> },
  { entidad: 'materias', nombre: materia.nombre, accion: 'Ver', ruta: '/materias/5', urlDelete: '/api/materias/5',
    permisos: gestion, accionParaTodos: true, paginada: true, crear: 'Crear materia', urlCrear: '/materias/crear',
    vista: vacio => <MateriasList materias={vacio ? [] : [materia]} {...paginacion} totalElements={vacio ? 0 : 25} /> },
  { entidad: 'usuarios', nombre: 'Pérez Ana', accion: 'Editar', ruta: '/usuarios/5', urlDelete: '/api/departamentos/6/usuarios/5',
    permisos: gestion, accionParaTodos: false, paginada: true, crear: 'Crear usuario', urlCrear: '/usuarios/crear',
    vista: vacio => <UsuariosList usuarios={vacio ? [] : [usuario]} {...paginacion} totalElements={vacio ? 0 : 25} /> },
];

let client: QueryClient;
let mobile: boolean;
const listeners = new Set<() => void>();
const request = vi.mocked(customInstance);
function mostrar(contenido: ReactNode) { return render(<QueryClientProvider client={client}>{contenido}</QueryClientProvider>); }
function cambiarViewport(esMobile: boolean) { act(() => { mobile = esMobile; listeners.forEach(listener => listener()); }); }
function filaActual() { return mobile ? screen.getByRole('article') : within(screen.getByRole('table')).getAllByRole('row')[1]; }

beforeEach(() => {
  vi.mocked(toast).mockClear();
  contexto.rol = 'SYSTEM_ADMIN'; contexto.push.mockClear(); cambiarPagina.mockClear();
  mobile = true; listeners.clear(); request.mockReset(); request.mockResolvedValue(undefined);
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
    media: query, get matches() { return mobile; }, onchange: null,
    addEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => { listeners.add(listener as () => void); },
    removeEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => { listeners.delete(listener as () => void); },
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
});
afterEach(() => { cleanup(); client.clear(); vi.restoreAllMocks(); });

describe.each(casos)('lista responsive de $entidad', caso => {
  it('muestra el motivo del bloqueo por dependencias mediante un toast y conserva la entidad', async () => {
    const motivo = `No se puede eliminar ${caso.nombre} porque tiene entidades relacionadas.`;
    request.mockRejectedValueOnce({ isAxiosError: true, response: { status: 400, data: { errors: { Error: motivo } } } });
    mostrar(caso.vista());
    const user = userEvent.setup();
    await user.click(within(filaActual()).getByRole('button', { name: /^Eliminar/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Eliminar/ }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: motivo, variant: 'destructive' })));
    expect(filaActual()).toHaveTextContent(caso.entidad === 'usuarios' ? 'Pérez' : caso.nombre);
    expect(request).toHaveBeenCalledTimes(1);
  });
  it.each(['SYSTEM_ADMIN', 'DOCENTE'] as const)('su skeleton conserva columnas y detalles móviles para %s', rol => {
    contexto.rol = rol;
    const entity = ({ 'departamentos': 'departamentos', 'áreas': 'areas', 'carreras': 'carreras', 'materias': 'materias', 'usuarios': 'usuarios' } as Record<string, EntityKind>)[caso.entidad];
    mobile = false;
    const loaded = mostrar(caso.vista());
    const skeleton = render(<EntityListSkeleton entity={entity} role={rol} rows={1} />);
    expect(skeleton.container.querySelectorAll('thead th')).toHaveLength(loaded.container.querySelectorAll('thead th').length);
    expect(skeleton.container.querySelectorAll('[data-slot="pagination-skeleton"]')).toHaveLength(caso.paginada ? 2 : 0);
    cambiarViewport(true);
    const card = loaded.container.querySelector('article')!;
    const placeholder = skeleton.container.querySelector('article')!;
    expect(placeholder.querySelectorAll('dt')).toHaveLength(card.querySelectorAll('dt').length);
    expect(!!placeholder.querySelector('footer')).toBe(!!card.querySelector('footer'));
    expect(skeleton.container.querySelectorAll('[data-slot="sort-skeleton"]')).toHaveLength(loaded.container.querySelectorAll('select').length);
  });

  it.each([true, false])('presenta una sola vista y conserva navegación con móvil=%s', async esMobile => {
    mobile = esMobile; mostrar(caso.vista());
    const fila = filaActual();
    expect(!!screen.queryByRole('article')).toBe(esMobile);
    expect(!!screen.queryByRole('table')).toBe(!esMobile);
    expect(fila).toHaveTextContent(caso.entidad === 'usuarios' ? 'Pérez' : caso.nombre);
    await userEvent.click(within(fila).getByRole('button', { name: caso.accion }));
    expect(contexto.push).toHaveBeenCalledTimes(1);
    expect(contexto.push).toHaveBeenCalledWith(caso.ruta);
    expect(request).not.toHaveBeenCalled();
  });

  it.each(['SYSTEM_ADMIN', 'DIRECCION_ADMINISTRATIVA', 'SECRETARIA', 'ADMINISTRACION', 'DOCENTE', 'COORDINADOR_AREA', 'COORDINACION_COMISION_CURRICULAR'] as const)
    ('conserva las acciones de la tabla para el rol %s', rol => {
      contexto.rol = rol; mostrar(caso.vista());
      const fila = within(filaActual());
      const puedeEliminar = caso.permisos.includes(rol);
      expect(!!fila.queryByRole('button', { name: /^Eliminar/ })).toBe(puedeEliminar);
      expect(!!fila.queryByRole('button', { name: caso.accion })).toBe(caso.accionParaTodos || puedeEliminar);
      expect(request).not.toHaveBeenCalled();
    });

  it.each([true, false])('cancelar no elimina y confirmar envía una única petición con móvil=%s', async esMobile => {
    mobile = esMobile; const user = userEvent.setup(); mostrar(caso.vista());
    await user.click(within(filaActual()).getByRole('button', { name: /^Eliminar/ }));
    let dialogo = screen.getByRole('dialog');
    expect(dialogo).toHaveTextContent(caso.entidad === 'usuarios' ? 'Pérez' : caso.nombre);
    expect(request).not.toHaveBeenCalled();
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
    await user.click(within(filaActual()).getByRole('button', { name: /^Eliminar/ }));
    dialogo = screen.getByRole('dialog');
    await user.click(within(dialogo).getByRole('button', { name: /^Eliminar/ }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: caso.urlDelete, method: 'DELETE' }));
  });

  it('cambiar el ancho conserva datos y paginación sin nuevas consultas', async () => {
    mostrar(caso.vista());
    expect(screen.getAllByRole('article')).toHaveLength(1);
    cambiarViewport(false);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    cambiarViewport(true);
    expect(screen.getByRole('article', { name: caso.nombre })).toBeInTheDocument();
    if (caso.paginada) {
      expect(screen.getByText('Página 2 de 3')).toBeInTheDocument();
      await userEvent.click(screen.getByTitle('Página siguiente'));
      expect(cambiarPagina).toHaveBeenCalledTimes(1);
      expect(cambiarPagina).toHaveBeenCalledWith(2);
    }
    expect(request).not.toHaveBeenCalled();
  });

  it.each([true, false])('conserva el resultado vacío y el enlace de creación con móvil=%s', esMobile => {
    mobile = esMobile; mostrar(caso.vista(true));
    expect(screen.getByText(/No se encontraron/)).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: caso.crear })).toHaveAttribute('href', caso.urlCrear);
    expect(request).not.toHaveBeenCalled();
  });
});

describe('avisos de baja de usuarios con responsabilidades', () => {
  it.each([
    'No se puede dar de baja al usuario porque coordina una o más áreas. Primero debe reasignar o desasignar esas coordinaciones.',
    'No se puede dar de baja al usuario porque coordina una o más carreras. Primero debe reasignar la representación de esas carreras a otro usuario.',
    'No se puede dar de baja al usuario porque actualmente ocupa el cargo de Secretaría Académica. Primero debe asignar otra persona a Secretaría Académica del departamento.',
    'No se puede dar de baja al usuario porque actualmente ocupa el cargo de Dirección Administrativa. Primero debe asignar otra persona a Dirección Administrativa del departamento.',
    'No se puede dar de baja al usuario porque es docente responsable de uno o más programas en proceso. Primero debe reasignar esos programas a otro docente o finalizar su tramitación.',
  ])('muestra el motivo específico en el toast: %s', async motivo => {
    request.mockRejectedValueOnce({ isAxiosError: true, response: { status: 400, data: { errors: { Error: motivo } } } });
    mostrar(<UsuariosList usuarios={[usuario]} {...paginacion} />);
    const user = userEvent.setup();
    await user.click(within(filaActual()).getByRole('button', { name: /^Eliminar/ }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Eliminar usuario' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: '✗ No se puede dar de baja al usuario', description: motivo, variant: 'destructive' })));
    expect(filaActual()).toHaveTextContent('Pérez');
    expect(request).toHaveBeenCalledTimes(1);
  });
});

describe('información y orden de las tarjetas', () => {
  it('usuarios muestra únicamente el email y los roles del departamento activo', () => {
    mostrar(<UsuariosList usuarios={[usuario]} {...paginacion} />);
    const tarjeta = screen.getByRole('article');
    expect(tarjeta).toHaveTextContent('U-005');
    expect(tarjeta).toHaveTextContent('ana@example.test');
    expect(tarjeta).toHaveTextContent('Administración');
    expect(tarjeta).not.toHaveTextContent('otro-departamento@example.test');
    expect(tarjeta).not.toHaveTextContent(/administrador del sistema/i);
  });

  it('departamentos conserva el filtro al cambiar entre tarjetas y tabla', async () => {
    const user = userEvent.setup();
    mostrar(<DepartamentosList departamentos={[departamento, { id: 8, nombre: 'Matemática' }]} />);
    expect(screen.getAllByRole('article')).toHaveLength(2);
    await user.type(screen.getByRole('textbox', { name: 'Buscar departamentos' }), 'Mat');
    expect(screen.getByRole('article', { name: 'Matemática' })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'Computación' })).not.toBeInTheDocument();
    cambiarViewport(false);
    expect(screen.getByRole('textbox', { name: 'Buscar departamentos' })).toHaveValue('Mat');
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    expect(request).not.toHaveBeenCalled();
  });

  it('departamentos conserva los datos de contacto y el enlace web sin activarlo', () => {
    mostrar(<DepartamentosList departamentos={[departamento]} />);
    const tarjeta = screen.getByRole('article');
    expect(tarjeta).toHaveTextContent(departamento.direccion);
    expect(tarjeta).toHaveTextContent(departamento.telefono);
    expect(tarjeta).toHaveTextContent(departamento.email);
    expect(within(tarjeta).getByRole('link', { name: departamento.sitioWeb })).toHaveAttribute('href', departamento.sitioWeb);
    expect(request).not.toHaveBeenCalled();
  });

  it('materias conserva el orden por código al pasar a escritorio', async () => {
    const user = userEvent.setup();
    mostrar(<MateriasList materias={[{ id: 1, nombre: 'Álgebra', codigo: 'Z' }, { id: 2, nombre: 'Sistemas', codigo: 'A' }]} {...paginacion} />);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Ordenar por' }), 'codigo');
    expect(screen.getAllByRole('article').map(card => card.getAttribute('aria-label'))).toEqual(['Sistemas', 'Álgebra']);
    await user.click(screen.getByRole('button', { name: 'Orden ascendente, cambiar a descendente' }));
    cambiarViewport(false);
    const filas = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(filas.map(fila => within(fila).getAllByRole('cell')[0].textContent)).toEqual(['Álgebra', 'Sistemas']);
  });

  it('usuarios conserva el orden por email departamental al cambiar de vista', async () => {
    const user = userEvent.setup();
    const datos: UserResponseDTO[] = [
      { id: 1, apellido: 'Zapata', nombre: 'Ana', departamentos: [{ departamentoId: 6, email: 'a@example.test' }] },
      { id: 2, apellido: 'Alonso', nombre: 'Beto', departamentos: [{ departamentoId: 6, email: 'z@example.test' }] },
    ];
    mostrar(<UsuariosList usuarios={datos} {...paginacion} />);
    await user.selectOptions(screen.getByRole('combobox', { name: 'Ordenar por' }), 'email');
    expect(screen.getAllByRole('article').map(card => card.getAttribute('aria-label'))).toEqual(['Zapata Ana', 'Alonso Beto']);
    cambiarViewport(false); cambiarViewport(true);
    expect(screen.getByRole('combobox', { name: 'Ordenar por' })).toHaveValue('email');
    expect(screen.getAllByRole('article').map(card => card.getAttribute('aria-label'))).toEqual(['Zapata Ana', 'Alonso Beto']);
  });
});
