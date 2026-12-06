// Bridge between the just_bi web app and the desktop shell. Only these functions are exposed.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('justbiNative', {
  desktop: true,
  openProject: () => ipcRenderer.invoke('open-project'),
  saveProject: o => ipcRenderer.invoke('save-project', o),
  importCSV: () => ipcRenderer.invoke('import-csv'),
  readFile: p => ipcRenderer.invoke('read-file', p),
  chooseFolder: start => ipcRenderer.invoke('choose-folder', start),
  writeFolder: o => ipcRenderer.invoke('write-folder', o),
  openPath: p => ipcRenderer.invoke('open-path', p),
  saveFile: o => ipcRenderer.invoke('save-file', o),
  exportPDF: o => ipcRenderer.invoke('export-pdf', o),
  setTitle: t => ipcRenderer.send('set-title', t),
  copyImage: r => ipcRenderer.invoke('copy-image', r),
  readAppFile: rel => ipcRenderer.invoke('read-app-file', rel),
  onMenu: cb => ipcRenderer.on('menu', (_e, c) => cb(c)),
  onOpenPath: cb => ipcRenderer.on('open-path', (_e, o) => cb(o))
});
