import { Tray, Menu, nativeImage, app } from 'electron';
import { join } from 'path';
import { showWindow, hideWindow, getMainWindow } from './index';

let tray: Tray | null = null;

export function setupTray() {
  // Create a simple 16x16 tray icon (J letter)
  const icon = nativeImage.createFromBuffer(
    Buffer.alloc(0), // Placeholder — electron-vite will handle the icon
  ).resize({ width: 16, height: 16 });

  // Use a template image for macOS menu bar
  const trayIcon = nativeImage.createEmpty();
  tray = new Tray(trayIcon);

  tray.setToolTip('JARVIS - Easy Developer');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show/Hide',
      click: () => {
        const win = getMainWindow();
        if (win?.isVisible()) {
          hideWindow();
        } else {
          showWindow();
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Toggle Voice (⌘⇧J)',
      click: () => {
        const win = getMainWindow();
        win?.webContents.send('agent-event', 'toggle-voice', {});
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => app.quit(),
    },
  ]);

  tray.setContextMenu(contextMenu);

  tray.on('click', () => {
    const win = getMainWindow();
    if (win?.isVisible()) {
      hideWindow();
    } else {
      showWindow();
    }
  });
}
