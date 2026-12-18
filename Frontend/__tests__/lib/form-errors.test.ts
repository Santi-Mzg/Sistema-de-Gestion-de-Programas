import { describe, expect, it } from 'vitest';
import { formErrorMessage, getFormFieldErrors } from '@/lib/form-errors';

describe('errores de formulario', () => {
  it('conserva la prioridad del detalle en los consumidores existentes', () => {
    const error = { isAxiosError: true, response: { data: {
      errors: { nombre: 'Detalle del campo' }, message: 'Resumen', detail: 'Transporte',
    } } };
    expect(formErrorMessage(error)).toBe('Detalle del campo');
    const general = { isAxiosError: true, response: { data: {
      errors: { Error: 'Error general' }, message: 'Resumen',
    } } };
    expect(formErrorMessage(general)).toBe('Error general');
  });

  it('selecciona solo errores con texto de los campos permitidos y sus elementos', () => {
    const error = { isAxiosError: true, response: { data: { errors: {
      nombre: 'Requerido', 'items.0.nombre': 'Revisar', otro: 'Ignorado',
      email: ' ', legajo: 12, nombreExtra: 'Ignorado',
    } } } };
    expect(getFormFieldErrors(error, ['nombre', 'items', 'email', 'legajo']))
      .toEqual({ nombre: 'Requerido', 'items.0.nombre': 'Revisar' });
  });
});
