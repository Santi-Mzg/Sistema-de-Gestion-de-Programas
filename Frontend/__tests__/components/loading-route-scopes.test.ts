import { readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const appDirectory = path.resolve(process.cwd(), 'app');

function findRouteFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const filename = path.join(directory, entry.name);
    if (entry.isDirectory()) return findRouteFiles(filename);
    return entry.name === 'page.tsx' || entry.name === 'loading.tsx' ? [filename] : [];
  });
}

function routeUrl(directory: string): string {
  return '/' + path.relative(appDirectory, directory).split(path.sep)
    .filter(segment => segment && !segment.startsWith('(')).join('/');
}

const routeFiles = findRouteFiles(appDirectory);
const pages = routeFiles.filter(filename => path.basename(filename) === 'page.tsx')
  .map(filename => ({ directory: path.dirname(filename), url: routeUrl(path.dirname(filename)) }));
const loadings = new Set(routeFiles.filter(filename => path.basename(filename) === 'loading.tsx'));

function inheritedLoadings(directory: string): string[] {
  const boundaries: string[] = [];
  for (let current = directory; current !== path.dirname(appDirectory); current = path.dirname(current)) {
    const filename = path.join(current, 'loading.tsx');
    if (loadings.has(filename)) boundaries.push(current);
  }
  return boundaries;
}

describe('alcance de los skeletons de ruta', () => {
  it('conserva las URLs públicas sin duplicarlas al organizar los grupos de rutas', () => {
    const expected = [
      '/', '/login', '/forgot-password', '/set-password', '/mi-perfil',
      ...['areas', 'carreras', 'departamentos', 'materias', 'usuarios'].flatMap(entity => [
        `/${entity}`, `/${entity}/crear`, `/${entity}/[id]`,
      ]),
      '/programas', '/programas/crear', '/programas/[id]',
      '/programas/materia/[id]/versiones', '/programas/[id]/historial-estados',
      ...['administracion', 'secretaria', 'docente'].map(actor => `/programas/[id]/carga/${actor}`),
      '/programas/[id]/revision/area', '/programas/[id]/revision/secretaria',
      '/programas/[id]/revision/comision/[carreraId]',
    ];

    const urls = pages.map(page => page.url);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls).toEqual(expect.arrayContaining(expected));
  });

  it.each(pages)('$url solo queda dentro del loading de su propia pantalla', page => {
    const boundaries = inheritedLoadings(page.directory);
    const authenticated = path.relative(appDirectory, page.directory).split(path.sep)[0] === '(dashboard)';
    expect(boundaries).toHaveLength(authenticated ? 1 : 0);

    for (const boundary of boundaries) {
      // Un loading de listado no debe envolver detalles o formularios;
      // el de consulta tampoco debe envolver revisiones o el historial.
      const coveredUrls = pages.filter(candidate => {
        const relative = path.relative(boundary, candidate.directory);
        return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
      }).map(candidate => candidate.url);

      expect(coveredUrls).toEqual([page.url]);
    }
  });
});
