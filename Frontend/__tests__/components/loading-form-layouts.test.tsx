import { cleanup, render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AreaForm } from '@/components/forms/area-form';
import { CarreraForm } from '@/components/forms/carrera-form';
import { DepartamentoForm } from '@/components/forms/departamento-form';
import { MateriaForm } from '@/components/forms/materia-form';
import { UsuarioForm } from '@/components/forms/usuario-form';
import { EntityCreateSkeleton } from '@/components/ui/loading-skeletons';
import type { EntityKind } from '@/components/loading/list-skeletons';

const state = vi.hoisted(() => ({ setHeader: vi.fn(), toast: vi.fn() }));
vi.mock('@/context/role-context', () => ({ useRole: () => ({ activeRole: 'SYSTEM_ADMIN' }) }));
vi.mock('@/context/dept-context', () => ({ useDept: () => ({ activeDepartamento: { departamentoId: 6, departamentoNombre: 'Departamento sintético' } }) }));
vi.mock('@/context/header-context', () => ({ useHeader: () => ({ setHeader: state.setHeader }) }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/hooks/use-toast', () => ({ toast: state.toast, useToast: () => ({ toast: state.toast }) }));
vi.mock('@/app/api/custom-instance', () => ({ customInstance: vi.fn() }));
vi.mock('@/app/api/generated/client', async original => ({
  ...await original<typeof import('@/app/api/generated/client')>(),
  useListAreasDepartamento: () => ({ data: { content: [{ id: 1, nombre: 'Área sintética' }] }, isLoading: false }),
}));

let client: QueryClient;
beforeEach(() => { client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); });
afterEach(() => { cleanup(); client.clear(); });

const fields = 'input:not([type="checkbox"]):not([type="hidden"]), [role="combobox"]';
function gridSizes(container: HTMLElement, selector: string) {
  return Array.from(container.querySelectorAll('.grid')).filter(grid => grid.querySelector(selector)).map(grid => Array.from(grid.children).filter(child => child.matches(selector) || child.querySelector(selector)).length);
}

describe('estructura de los formularios de creación', () => {
  it.each([
    { entity: 'areas', Form: AreaForm },
    { entity: 'carreras', Form: CarreraForm },
    { entity: 'departamentos', Form: DepartamentoForm },
    { entity: 'materias', Form: MateriaForm },
    { entity: 'usuarios', Form: UsuarioForm },
  ])('el skeleton de $entity reserva los mismos campos y grillas que el formulario real', ({ entity, Form }) => {
    const loaded = render(<QueryClientProvider client={client}><Form /></QueryClientProvider>);
    const skeleton = render(<EntityCreateSkeleton entity={entity as EntityKind} />);
    expect(skeleton.container.querySelectorAll('[data-slot="field-skeleton"]')).toHaveLength(loaded.container.querySelectorAll(fields).length);
    expect(gridSizes(skeleton.container, '[data-slot="field-skeleton"]')).toEqual(gridSizes(loaded.container, fields));
  });
});
