import CONSTANTS from './constants';
import { t } from './i18n';
import { ImportTableForm } from './importTableForm';
import { Handler } from './importForm';

/** The parts of a rendered sidebar directory (ApplicationV2) that we use. */
export interface SidebarApp {
  id: string;
  element: HTMLElement;
}

export function renderSidebarButtons(app: SidebarApp, tab: string, handler: Handler): void {
  if (app.id !== tab) return;
  const { element } = app;
  if (element.querySelector('#inputButton')) return;

  const headerActions = element.querySelector('.header-actions');
  if (!headerActions) return;

  const wrapper = document.createElement('div');
  wrapper.style.cssText = 'flex: 0 0 100%; display: flex;';

  const button = document.createElement('button');
  button.id = 'inputButton';
  button.type = 'button';
  button.style.flex = '1';
  const icon = document.createElement('i');
  icon.className = 'fas fa-atlas';
  button.append(icon, ` ${t('Sidebar.ImportTables')}`);

  button.addEventListener('click', (e) => {
    e.preventDefault();
    // Reuse an open dialog rather than stacking a second window with the same id.
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const open = (foundry as any).applications.instances.get(CONSTANTS.module.name);
    if (open) {
      open.bringToFront();
      return;
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (new ImportTableForm(handler) as any).render(true);
  });

  wrapper.append(button);
  headerActions.append(wrapper);
}
