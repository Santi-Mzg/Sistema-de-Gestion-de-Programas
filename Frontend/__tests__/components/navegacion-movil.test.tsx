import type { ComponentProps, ReactNode } from 'react';
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Sidebar } from '@/components/nav/sidebar';
import { DepartamentoProvider } from '@/context/dept-context';
import { RoleProvider } from '@/context/role-context';
import type { UsuarioDepartamentoDTO } from '@/app/api/generated/model';

const estado = vi.hoisted(() => ({ navegar: vi.fn(), logout: vi.fn(), departamentos: [] as UsuarioDepartamentoDTO[] }));
vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: estado.navegar }) }));
vi.mock('next/link', () => ({ default: ({ onClick, children, ...props }: ComponentProps<'a'>) =>
  <a {...props} onClick={event => { event.preventDefault(); onClick?.(event); }}>{children}</a> }));
vi.mock('@/context/auth-context', () => ({ useAuth: () => ({ user: { departamentos: estado.departamentos } }) }));
vi.mock('@/hooks/use-logout', () => ({ useLogoutFlow: () => ({ logout: estado.logout }) }));

let desktop: boolean;
const cambiosDePantalla = new Set<() => void>();

function Proveedores({ children }: { children: ReactNode }) {
  return <DepartamentoProvider><RoleProvider>{children}</RoleProvider></DepartamentoProvider>;
}

beforeEach(() => {
  estado.departamentos = [
    { departamentoId: 1, departamentoNombre: 'Ciencias e Ingeniería de la Computación', roles: ['ADMINISTRACION', 'DOCENTE'] },
    { departamentoId: 2, departamentoNombre: 'Matemática', roles: ['DOCENTE'] },
  ];
  localStorage.clear();
  estado.navegar.mockClear(); estado.logout.mockClear();
  desktop = false; cambiosDePantalla.clear();
  vi.spyOn(window, 'matchMedia').mockImplementation(query => ({
    media: query, get matches() { return desktop; }, onchange: null,
    addEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => { cambiosDePantalla.add(listener as () => void); },
    removeEventListener: (_event: string, listener: EventListenerOrEventListenerObject) => { cambiosDePantalla.delete(listener as () => void); },
    addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn(),
  }));
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); });

describe('navegación móvil y contexto compartido', () => {
  it('abre el menú, muestra los recursos del rol y permite cerrarlo con Escape devolviendo el foco', async () => {
    const user = userEvent.setup(); render(<Sidebar />, { wrapper: Proveedores });
    const abrir = screen.getByRole('button', { name: 'Abrir menú principal' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(abrir);
    const menu = screen.getByRole('dialog', { name: 'Menú principal' });
    expect(within(menu).getByRole('link', { name: 'Inicio' })).toHaveAttribute('aria-current', 'page');
    expect(within(menu).getByRole('link', { name: 'Programas' })).toHaveAttribute('href', '/programas');
    expect(within(menu).queryByRole('link', { name: 'Departamentos' })).not.toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await waitFor(() => expect(abrir).toHaveFocus());
    expect(estado.navegar).not.toHaveBeenCalled();
  });

  it('cierra el menú al elegir un recurso y conserva su destino', async () => {
    const user = userEvent.setup(); render(<Sidebar />, { wrapper: Proveedores });
    await user.click(screen.getByRole('button', { name: 'Abrir menú principal' }));
    const programas = within(screen.getByRole('dialog')).getByRole('link', { name: 'Programas' });
    expect(programas).toHaveAttribute('href', '/programas');
    await user.click(programas);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('aplica el departamento, muestra solo sus roles y vuelve a Inicio sin confirmar un rol anterior', async () => {
    const user = userEvent.setup(); render(<Sidebar />, { wrapper: Proveedores });
    await user.click(screen.getByRole('button', { name: 'Abrir menú principal' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Seleccionar departamento' }));
    const departamentos = screen.getByRole('dialog', { name: 'Seleccionar departamento' });
    await user.click(within(departamentos).getByRole('button', { name: 'Matemática' }));
    expect(estado.navegar).not.toHaveBeenCalled();
    await user.click(within(departamentos).getByRole('button', { name: 'Confirmar' }));
    expect(localStorage.getItem('activeDept')).toBe('Matemática');
    expect(localStorage.getItem('activeRole')).toBe('DOCENTE');
    expect(estado.navegar).toHaveBeenCalledTimes(1);
    expect(estado.navegar).toHaveBeenCalledWith('/');
    const menu = screen.getByRole('dialog', { name: 'Menú principal' });
    await user.click(within(menu).getByRole('button', { name: 'Seleccionar rol' }));
    const roles = screen.getByRole('dialog', { name: 'Seleccionar rol' });
    expect(within(roles).getByRole('button', { name: 'Docente' })).toBeInTheDocument();
    expect(within(roles).queryByRole('button', { name: 'Administración' })).not.toBeInTheDocument();
    await user.click(within(roles).getByRole('button', { name: 'Confirmar' }));
    expect(localStorage.getItem('activeRole')).toBe('DOCENTE');
  });

  it('cambiar el rol desde el móvil actualiza los recursos y conserva la navegación a Inicio', async () => {
    const user = userEvent.setup(); render(<Sidebar />, { wrapper: Proveedores });
    await user.click(screen.getByRole('button', { name: 'Abrir menú principal' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Seleccionar rol' }));
    const roles = screen.getByRole('dialog', { name: 'Seleccionar rol' });
    await user.click(within(roles).getByRole('button', { name: 'Docente' }));
    expect(estado.navegar).not.toHaveBeenCalled();
    await user.click(within(roles).getByRole('button', { name: 'Confirmar' }));
    expect(estado.navegar).toHaveBeenCalledTimes(1);
    expect(estado.navegar).toHaveBeenCalledWith('/');
    const menu = screen.getByRole('dialog', { name: 'Menú principal' });
    expect(within(menu).getByRole('link', { name: 'Mi perfil' })).toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();
    expect(within(menu).queryByRole('link', { name: 'Materias' })).not.toBeInTheDocument();
  });

  it('la barra superior informa el contexto sin ofrecer otro acceso a los selectores', async () => {
    const user = userEvent.setup(); render(<Sidebar />, { wrapper: Proveedores });
    const contexto = screen.getByRole('group', { name: 'Contexto activo' });
    expect(contexto).toHaveTextContent('Ciencias e Ingeniería de la Computación');
    expect(contexto).toHaveTextContent('Administración');
    expect(within(contexto).queryByRole('button')).not.toBeInTheDocument();
    expect(within(contexto).queryByRole('link')).not.toBeInTheDocument();
    expect(contexto).not.toHaveAttribute('tabindex');
    await user.click(contexto);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cierra el panel al pasar a escritorio para no dejar bloqueado el contenido', async () => {
    const user = userEvent.setup(); render(<Sidebar />, { wrapper: Proveedores });
    await user.click(screen.getByRole('button', { name: 'Abrir menú principal' }));
    act(() => { desktop = true; cambiosDePantalla.forEach(listener => listener()); });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('sin departamentos no habilita selectores ni inventa recursos disponibles', async () => {
    estado.departamentos = [];
    const user = userEvent.setup(); render(<Sidebar />, { wrapper: Proveedores });
    await user.click(screen.getByRole('button', { name: 'Abrir menú principal' }));
    const menu = screen.getByRole('dialog');
    expect(within(menu).getByRole('button', { name: 'Seleccionar departamento' })).toBeDisabled();
    expect(within(menu).getByRole('button', { name: 'Seleccionar rol' })).toBeDisabled();
    expect(within(menu).queryByRole('link', { name: 'Programas' })).not.toBeInTheDocument();
    expect(estado.navegar).not.toHaveBeenCalled();
  });

  it('cancelar el selector conserva el contexto y el menú abierto', async () => {
    const user = userEvent.setup(); render(<Sidebar />, { wrapper: Proveedores });
    await user.click(screen.getByRole('button', { name: 'Abrir menú principal' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Seleccionar departamento' }));
    const departamentos = screen.getByRole('dialog', { name: 'Seleccionar departamento' });
    await user.click(within(departamentos).getByRole('button', { name: 'Matemática' }));
    await user.click(within(departamentos).getByRole('button', { name: 'Cancelar' }));
    const menu = screen.getByRole('dialog', { name: 'Menú principal' });
    expect(within(menu).getByRole('button', { name: 'Seleccionar departamento' })).toHaveTextContent('Ciencias e Ingeniería de la Computación');
    expect(estado.navegar).not.toHaveBeenCalled();
    await user.click(within(menu).getByRole('button', { name: 'Seleccionar departamento' }));
    expect(within(screen.getByRole('dialog', { name: 'Seleccionar departamento' })).getByRole('button', { name: 'Confirmar' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Contexto activo' })).toHaveTextContent('Ciencias e Ingeniería de la Computación');
  });
});
