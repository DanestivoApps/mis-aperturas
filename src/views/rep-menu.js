// Menú ⋯ de un repertorio: editar, exportar, reiniciar y borrar.
import { toast, download, safeFilename, dropdown } from '../dom.js';
import { addRepertoire, removeRepertoire, save } from '../store.js';
import { icon } from '../icons.js';
import { newRepertoire, exportPgn, resetProgress } from '../repertoire.js';
import { restoreCourse, repSnapshot, restoreSnapshot } from '../courses.js';

export function rerender() {
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}

const undo = (rep, snap) => ({
  label: 'Deshacer',
  onClick: () => {
    restoreSnapshot(rep, snap);
    rerender();
  },
});

export function repMenu(rep) {
  return dropdown(icon('more'), [
    { label: 'Ver y editar las jugadas', href: `#/editar/${rep.id}` },
    {
      label: 'Cambiar el nombre',
      onClick: () => {
        const name = prompt('Nuevo nombre del repertorio:', rep.name);
        if (!name?.trim()) return;
        rep.name = name.trim();
        save(rep);
        rerender();
      },
    },
    {
      label: 'Duplicar',
      title: 'Copia las jugadas y comentarios, sin el progreso de repaso',
      onClick: () => {
        const copy = newRepertoire(`${rep.name} (copia)`, rep.color);
        copy.positions = structuredClone(rep.positions);
        addRepertoire(copy);
        toast('Repertorio duplicado, sin progreso', 'ok');
        location.hash = `#/apertura/${copy.id}`;
      },
    },
    { label: 'Exportar PGN', onClick: () => download(`${safeFilename(rep.name)}.pgn`, exportPgn(rep), 'application/x-chess-pgn') },
    'sep',
    {
      label: 'Volver a aprender desde cero',
      title: 'Todas las jugadas vuelven a ser nuevas',
      onClick: () => {
        if (!confirm(`¿Volver a aprender "${rep.name}" desde cero? Todas sus lecciones quedarán por hacer.`)) return;
        const snap = repSnapshot(rep);
        resetProgress(rep);
        save(rep);
        toast('Progreso reiniciado: todas las lecciones están por hacer', 'ok', undo(rep, snap));
        rerender();
      },
    },
    rep.source
      ? {
          label: 'Restaurar el curso original',
          title: 'Quita tus cambios y recupera el curso tal cual está en la biblioteca (tu progreso se conserva)',
          onClick: () => {
            if (!confirm(`¿Restaurar "${rep.name}" como en la biblioteca? Se quitan las jugadas que añadiste tú y vuelven las que borraste.`)) return;
            const snap = repSnapshot(rep);
            restoreCourse(rep);
            toast('Curso restaurado como en la biblioteca', 'ok', undo(rep, snap));
            rerender();
          },
        }
      : null,
    'sep',
    {
      label: 'Borrar',
      danger: true,
      onClick: () => {
        if (!confirm(`¿Seguro que quieres borrar "${rep.name}"? No se puede deshacer.`)) return;
        removeRepertoire(rep.id);
        toast('Repertorio borrado');
        location.hash = '#/';
      },
    },
  ], { label: `Más opciones de ${rep.name}` });
}
