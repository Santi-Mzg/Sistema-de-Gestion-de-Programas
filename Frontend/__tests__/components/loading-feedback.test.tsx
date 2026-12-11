import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LoadingButton } from '@/components/ui/loading-button';
import LoadingSpinner, { RefreshIndicator } from '@/components/ui/loading-spinner';
import { DashboardSkeleton, EntityCreateSkeleton, EntityDetailSkeleton, EntityListSkeleton, OptionsSkeleton, ProgramFormSkeleton, ProgramListSkeleton, TimelineSkeleton } from '@/components/ui/loading-skeletons';

afterEach(cleanup);

describe('indicadores de carga accesibles', () => {
  it.each([
    { name: 'tabla de entidades', loader: (label: string) => <EntityListSkeleton entity="areas" label={label} /> },
    { name: 'creación de entidades', loader: (label: string) => <EntityCreateSkeleton entity="carreras" label={label} /> },
    { name: 'detalle', loader: (label: string) => <EntityDetailSkeleton entity="materias" label={label} /> },
    { name: 'panel', loader: (label: string) => <DashboardSkeleton role="ADMINISTRACION" label={label} /> },
    { name: 'opciones', loader: (label: string) => <OptionsSkeleton kind="usuarios" label={label} /> },
    { name: 'historial', loader: (label: string) => <TimelineSkeleton label={label} /> },
    { name: 'formulario de programa', loader: (label: string) => <ProgramFormSkeleton kind="docente" label={label} /> },
    { name: 'programas', loader: (label: string) => <ProgramListSkeleton label={label} /> },
  ])('anuncia la espera sin ofrecer controles ficticios: $name', ({ loader }) => {
      const { container } = render(loader('Cargando contenido de prueba...'));
      expect(screen.getByRole('status')).toHaveTextContent('Cargando contenido de prueba...');
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(screen.queryByRole('link')).not.toBeInTheDocument();
      for (const shape of container.querySelectorAll('[data-slot="skeleton"]')) {
        expect(shape).toHaveAttribute('aria-hidden', 'true');
      }
    });

  it('el spinner conserva un mensaje accesible aunque se muestre solo el icono', () => {
    render(<LoadingSpinner size="sm" />);
    expect(screen.getByRole('status')).toHaveTextContent('Cargando...');
  });

  it('impide otro envío durante la acción y recupera el botón al finalizar', async () => {
    const onClick = vi.fn();
    const view = render(<LoadingButton loading loadingText="Guardando..." onClick={onClick}>Guardar</LoadingButton>);
    const saving = screen.getByRole('button', { name: 'Guardando...' });
    expect(saving).toBeDisabled();
    expect(saving).toHaveAttribute('aria-busy', 'true');
    await userEvent.click(saving);
    expect(onClick).not.toHaveBeenCalled();

    view.rerender(<LoadingButton onClick={onClick}>Guardar</LoadingButton>);
    const save = screen.getByRole('button', { name: 'Guardar' });
    expect(save).toBeEnabled();
    expect(save).not.toHaveAttribute('aria-busy', 'true');
    await userEvent.click(save);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('respeta un bloqueo del formulario aunque no haya una petición pendiente', () => {
    render(<LoadingButton disabled>Guardar</LoadingButton>);
    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDisabled();
  });

  it('retira el indicador de actualización cuando finaliza el refetch', () => {
    const view = render(<RefreshIndicator active text="Actualizando listado..." />);
    expect(screen.getByRole('status')).toHaveTextContent('Actualizando listado...');
    view.rerender(<RefreshIndicator active={false} />);
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
