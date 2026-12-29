import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { ProgramaResponseDTO, Rol } from '@/app/api/generated/model';
import { ProgramasList } from '@/components/pages/programas-list';
import { ProgramasListCoordinador } from '@/components/pages/programas-list-coordinador';
import { ProgramasListReduced } from '@/components/pages/programas-list-reduced';
import { ProgramasListReducedCoord } from '@/components/pages/programas-list-reduced-coordinador';
import { customInstance } from '@/app/api/custom-instance';

const contexto = vi.hoisted(() => ({
  rol: 'SECRETARIA' as Rol, carreras: ['Ingeniería', 'Licenciatura'], push: vi.fn(),
  header: { title: '', subtitle: '', setHeader: vi.fn() },
}));
vi.mock('@/context/role-context', () => ({ useRole: () => ({ activeRole: contexto.rol }) }));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: { departamentoId: 6, carrerasComoComision: contexto.carreras } }) }));
vi.mock('@/context/header-context', () => ({ useHeader: () => contexto.header }));
vi.mock('next/navigation', () => ({ usePathname: () => '/programas', useRouter: () => ({ push: contexto.push }) }));
vi.mock('@/app/api/custom-instance', () => ({ customInstance: vi.fn() }));
vi.mock('@/hooks/use-toast', () => ({ toast: vi.fn() }));

const programa: ProgramaResponseDTO = {
  id: 12, anio: 2026, estado: 'APROBADO',
  materia: { id: 8, nombre: 'Algoritmos y estructuras de datos', codigo: 'ALG', departamento: 'Ciencias e Ingeniería de la Computación' },
  docenteResponsable: { apellido: 'Pérez', nombre: 'Ana', legajo: 'DOC-PRUEBA' },
  bloqueMultiple: [
    { carreraNombre: 'Ingeniería', plan: { id: 8, anio: '2024', version: 1 }, aprobadoPorComision: false },
    { carreraNombre: 'Ingeniería', plan: { id: 9, anio: '2025', version: 2 }, aprobadoPorComision: false },
    { carreraNombre: 'Licenciatura', plan: { id: 10, anio: '2026', version: 1 }, aprobadoPorComision: false },
    { carreraNombre: 'Carrera ajena', plan: { id: 11, anio: '2026', version: 1 }, aprobadoPorComision: false },
  ],
};
const paginacion = { page: 0, pageSize: 10, totalPages: 3, totalElements: 21, onPageChange: vi.fn() };
let client: QueryClient;
let mobile: boolean;
const listeners = new Set<() => void>();
const request = vi.mocked(customInstance);
function vista(contenido: ReactNode) { return <QueryClientProvider client={client}>{contenido}</QueryClientProvider>; }
function lista(datos = [programa]) { return <ProgramasList programas={datos} esVistaVersiones={false} {...paginacion} />; }
function cambiarViewport(esMobile: boolean) { act(() => { mobile = esMobile; listeners.forEach(listener => listener()); }); }

beforeEach(() => {
  mobile = true; listeners.clear();
  contexto.rol = 'SECRETARIA'; contexto.carreras = ['Ingeniería', 'Licenciatura'];
  contexto.push.mockClear(); paginacion.onPageChange.mockClear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  request.mockReset(); request.mockResolvedValue(programa);
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
    media: query, get matches() { return mobile; }, onchange: null,
    addEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => { listeners.add(listener as () => void); },
    removeEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => { listeners.delete(listener as () => void); },
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
  HTMLElement.prototype.scrollIntoView = vi.fn();
});
afterEach(() => { cleanup(); client.clear(); vi.restoreAllMocks(); });

describe('tarjetas móviles de programas', () => {
  it('presenta los datos y una sola instancia de cada acción, sin consultar nuevamente el backend', () => {
    render(vista(lista()));
    const tarjeta = screen.getByRole('article', { name: 'Algoritmos y estructuras de datos (2026)' });
    expect(tarjeta).toHaveTextContent('ALG');
    expect(tarjeta).toHaveTextContent('Pérez, Ana');
    expect(tarjeta).toHaveTextContent('DOC-PRUEBA');
    expect(tarjeta).toHaveTextContent('Ciencias e Ingeniería de la Computación');
    expect(within(tarjeta).getByText('Ver')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Ver programa de/ })).toHaveLength(1);
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it.each([
    ['ADMINISTRACION', 'RECHAZADO_A_ADMINISTRACION', 'Completar', '/programas/12/carga/administracion'],
    ['SECRETARIA', 'PENDIENTE_DE_SECRETARIA_INICIAL', 'Completar', '/programas/12/carga/secretaria'],
    ['DOCENTE', 'RECHAZADO_A_DOCENTE', 'Completar', '/programas/12/carga/docente'],
    ['COORDINADOR_AREA', 'PENDIENTE_DE_COORDINACION_AREA', 'Revisar', '/programas/12/revision/area'],
    ['SECRETARIA', 'PENDIENTE_DE_SECRETARIA_FINAL', 'Revisar', '/programas/12/revision/secretaria'],
  ] as const)('conserva la acción de %s en %s', async (rol, estado, accion, ruta) => {
    contexto.rol = rol;
    render(vista(lista([{ ...programa, estado }])));
    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${accion} programa de`) }));
    expect(contexto.push).toHaveBeenCalledTimes(1);
    expect(contexto.push).toHaveBeenCalledWith(ruta);
    expect(request).not.toHaveBeenCalled();
  });

  it.each(['SECRETARIA', 'SYSTEM_ADMIN', 'ADMINISTRACION', 'DOCENTE', 'DIRECCION_ADMINISTRATIVA', 'COORDINADOR_AREA', 'COORDINACION_COMISION_CURRICULAR'] as const)
    ('respeta los permisos de PDF y eliminación para %s', async rol => {
      contexto.rol = rol; render(vista(lista()));
      const puede = rol === 'SECRETARIA' || rol === 'SYSTEM_ADMIN';
      expect(!!screen.queryByRole('button', { name: /Generar PDF de/ })).toBe(puede);
      await userEvent.click(screen.getByRole('button', { name: /Más acciones de/ }));
      expect(screen.queryByRole('menuitem', { name: /Eliminar programa de/ })).not.toBeInTheDocument();
      expect(request).not.toHaveBeenCalled();
    });

  it('sin aprobación no ofrece PDF y al cambiar de contexto descarta la confirmación de eliminación', async () => {
    const user = userEvent.setup();
    const pagina = render(vista(lista([{ ...programa, estado: 'PENDIENTE_DE_DOCENTE' }])));
    expect(screen.queryByRole('button', { name: /Generar PDF de/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    await user.click(screen.getByRole('menuitem', { name: /Eliminar programa de/ }));
    expect(screen.getByRole('dialog', { name: 'Confirmar eliminación' })).toBeInTheDocument();
    contexto.rol = 'DOCENTE'; pagina.rerender(vista(lista()));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });

  it('confirmar la eliminación desde una tarjeta envía una sola petición', async () => {
    const user = userEvent.setup(); render(vista(lista([{ ...programa, estado: 'PENDIENTE_DE_DOCENTE' }])));
    await user.click(screen.getByRole('button', { name: /Más acciones de/ }));
    await user.click(screen.getByRole('menuitem', { name: /Eliminar programa de/ }));
    const dialogo = screen.getByRole('dialog', { name: 'Confirmar eliminación' });
    await user.click(within(dialogo).getByRole('button', { name: 'Eliminar programa' }));
    await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: 'DELETE', url: '/api/programas/12' }));
  });

  it('abre el selector de planes una sola vez y cancelar no genera un PDF', async () => {
    const user = userEvent.setup(); render(vista(lista()));
    await user.click(screen.getByRole('button', { name: /Generar PDF de/ }));
    const dialogo = await screen.findByRole('dialog', { name: 'Generar PDF' });
    await within(dialogo).findByRole('checkbox', { name: 'Todos los planes' });
    expect(request).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET', url: '/api/programas/12' }));
    await user.click(within(dialogo).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('conserva orden, datos y paginación al pasar de tarjetas a tabla', async () => {
    const user = userEvent.setup();
    const datos = Object.freeze([programa, { ...programa, id: 14, anio: 2024 }]);
    render(vista(<ProgramasList programas={[...datos]} esVistaVersiones={false} {...paginacion} />));
    await user.selectOptions(screen.getByRole('combobox', { name: 'Ordenar por' }), 'anio');
    expect(screen.getAllByRole('article').map(card => card.getAttribute('aria-label'))).toEqual([
      'Algoritmos y estructuras de datos (2024)', 'Algoritmos y estructuras de datos (2026)',
    ]);
    await user.click(screen.getByRole('button', { name: 'Orden ascendente, cambiar a descendente' }));
    await user.click(screen.getByTitle('Página siguiente'));
    expect(paginacion.onPageChange).toHaveBeenCalledTimes(1);
    expect(paginacion.onPageChange).toHaveBeenCalledWith(1);
    cambiarViewport(false);
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    const filas = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(filas.map(fila => within(fila).getAllByRole('cell')[0].textContent)).toEqual(['2026', '2024']);
    expect(screen.getAllByRole('button', { name: /Ver programa de/ })).toHaveLength(2);
    expect(datos.map(item => item.anio)).toEqual([2026, 2024]);
    expect(request).not.toHaveBeenCalled();
  });

  it('las versiones muestran todos los años sin creación ni paginación', () => {
    contexto.rol = 'ADMINISTRACION';
    const datos = Array.from({ length: 15 }, (_, i) => ({ ...programa, id: i, anio: 2010 + i }));
    render(vista(<ProgramasList programas={datos} esVistaVersiones />));
    expect(screen.getAllByRole('article')).toHaveLength(15);
    expect(screen.getAllByRole('article')[0]).toHaveAccessibleName('Algoritmos y estructuras de datos (2024)');
    expect(screen.queryByRole('button', { name: /Nuevo programa/ })).not.toBeInTheDocument();
    expect(screen.queryByTitle('Página siguiente')).not.toBeInTheDocument();
  });

  it('hidrata una tabla del servidor como tarjetas sin errores de hidratación', () => {
    const contenido = vista(lista());
    const container = document.createElement('div'); document.body.appendChild(container);
    container.innerHTML = renderToString(contenido);
    expect(container.querySelector('table')).not.toBeNull();
    const errores = vi.spyOn(console, 'error');
    render(contenido, { container, hydrate: true });
    expect(screen.getByRole('article')).toBeInTheDocument();
    expect(container.querySelector('table')).toBeNull();
    expect(errores).not.toHaveBeenCalled();
  });
});

describe('tarjetas de pendientes y CCC', () => {
  it('CCC conserva una tarjeta por plan y aplica el filtro de carrera sin incluir carreras ajenas', () => {
    contexto.rol = 'COORDINACION_COMISION_CURRICULAR';
    const pagina = render(vista(<ProgramasListCoordinador programas={[programa]} filterCarreraPlan="todos" {...paginacion} />));
    expect(screen.getAllByRole('article')).toHaveLength(3);
    expect(screen.getByRole('article', { name: /Ingeniería - Plan 2024-1/ })).toBeInTheDocument();
    expect(screen.getByRole('article', { name: /Ingeniería - Plan 2025-2/ })).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: /Carrera ajena/ })).not.toBeInTheDocument();
    pagina.rerender(vista(<ProgramasListCoordinador programas={[programa]} filterCarreraPlan="Ingeniería" {...paginacion} />));
    expect(screen.getAllByRole('article')).toHaveLength(2);
    expect(screen.queryByRole('article', { name: /Licenciatura/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Completar|Revisar|Generar PDF/ })).not.toBeInTheDocument();
  });

  it('los pendientes CCC excluyen los planes aprobados y revisan el plan elegido', async () => {
    contexto.rol = 'COORDINACION_COMISION_CURRICULAR'; contexto.carreras = ['Ingeniería'];
    const datos = { ...programa, bloqueMultiple: programa.bloqueMultiple!.map((bloque, i) => ({ ...bloque, aprobadoPorComision: i === 0 })) };
    render(vista(<ProgramasListReducedCoord programas={[datos]} {...paginacion} />));
    const tarjeta = screen.getByRole('article', { name: /Ingeniería - Plan 2025-2/ });
    expect(screen.getAllByRole('article')).toHaveLength(1);
    await userEvent.click(within(tarjeta).getByRole('button', { name: /Revisar programa de/ }));
    expect(contexto.push).toHaveBeenCalledTimes(1);
    expect(contexto.push).toHaveBeenCalledWith('/programas/12/revision/comision/9');
  });

  it('los pendientes docentes conservan el callback y omiten los datos del docente como la tabla', async () => {
    contexto.rol = 'DOCENTE'; const continuar = vi.fn();
    render(vista(<ProgramasListReduced programas={[programa]} onRowClick={continuar} {...paginacion} />));
    const tarjeta = screen.getByRole('article');
    expect(within(tarjeta).queryByText('Docente')).not.toBeInTheDocument();
    expect(within(tarjeta).queryByText(/DOC-PRUEBA/)).not.toBeInTheDocument();
    await userEvent.click(within(tarjeta).getByRole('button', { name: /Completar programa de/ }));
    expect(continuar).toHaveBeenCalledTimes(1);
    expect(continuar).toHaveBeenCalledWith(12);
  });

  it.each([
    ['general', () => <ProgramasList programas={[]} esVistaVersiones={false} {...paginacion} totalElements={0} />, 'No se encontraron programas con los filtros seleccionados'],
    ['CCC', () => <ProgramasListCoordinador programas={[]} filterCarreraPlan="todos" {...paginacion} totalElements={0} />, 'No se encontraron programas con los filtros seleccionados'],
    ['pendientes', () => <ProgramasListReduced programas={[]} onRowClick={vi.fn()} {...paginacion} totalElements={0} />, 'Sin programas pendientes'],
    ['pendientes CCC', () => <ProgramasListReducedCoord programas={[]} {...paginacion} totalElements={0} />, 'No hay programas pendientes de revisión.'],
  ] as const)('la lista %s distingue el resultado vacío sin ofrecer ordenamiento', (_nombre, contenido, mensaje) => {
    render(vista(contenido()));
    expect(screen.getByText(mensaje)).toBeInTheDocument();
    expect(screen.queryByRole('article')).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Ordenar por' })).not.toBeInTheDocument();
    expect(screen.queryByTitle('Página siguiente')).not.toBeInTheDocument();
    expect(request).not.toHaveBeenCalled();
  });
});
