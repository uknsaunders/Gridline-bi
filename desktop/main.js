// just_bi desktop shell (Electron). Loads the web app from ./app and adds native files, PDF export and menus.
const electron = require('electron');
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, clipboard } = electron;
const path = require('path');
const fs = require('fs/promises');

let win = null;
let pendingPath = null;
const fileArg = argv => argv.find(a => /\.(justbi|gridline)$/i.test(a));

function decode(buf) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); }
  catch (e) { return new TextDecoder('windows-1252').decode(buf); } // Excel "CSV (Comma delimited)" files
}

async function openPath(p) {
  try { win.webContents.send('open-path', { path: p, text: decode(await fs.readFile(p)) }); app.addRecentDocument(p); }
  catch (e) { dialog.showErrorBox('Could not open file', String(e.message || e)); }
}

function send(cmd) { if (win) win.webContents.send('menu', cmd); }

function buildMenu() {
  const t = [
    { label: 'File', submenu: [
      { label: 'New project', accelerator: 'CmdOrCtrl+N', click: () => send('new') },
      { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: () => send('open') },
      { type: 'separator' },
      { label: 'Save', accelerator: 'CmdOrCtrl+S', click: () => send('save') },
      { label: 'Save as…', accelerator: 'CmdOrCtrl+Shift+S', click: () => send('saveas') },
      { type: 'separator' },
      { label: 'Import CSV…', accelerator: 'CmdOrCtrl+I', click: () => send('import') },
      { label: 'Print…', accelerator: 'CmdOrCtrl+P', click: () => send('print') },
      { label: 'Export PDF…', accelerator: 'CmdOrCtrl+Shift+P', click: () => send('pdf') },
      { type: 'separator' },
      { role: 'quit', label: 'Exit' }] },
    { label: 'Edit', submenu: [
      { label: 'Undo', accelerator: 'CmdOrCtrl+Z', click: () => send('undo') },
      { label: 'Redo', accelerator: 'CmdOrCtrl+Y', click: () => send('redo') },
      { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [
      { label: 'Contents', accelerator: 'CmdOrCtrl+1', click: () => send('view:contents') },
      { label: 'Data', accelerator: 'CmdOrCtrl+2', click: () => send('view:data') },
      { label: 'Model', accelerator: 'CmdOrCtrl+3', click: () => send('view:model') },
      { label: 'Report', accelerator: 'CmdOrCtrl+4', click: () => send('view:report') },
      { label: 'Security', accelerator: 'CmdOrCtrl+5', click: () => send('view:security') },
      { label: 'Publish', accelerator: 'CmdOrCtrl+6', click: () => send('view:publish') },
      { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' },
      { type: 'separator' }, { role: 'togglefullscreen' }, { role: 'reload' }, { role: 'toggleDevTools' }] },
    { label: 'Help', submenu: [
      { label: 'Project on GitHub', click: () => shell.openExternal('https://github.com/uknsaunders/gridline-bi') },
      { label: 'About just_bi', click: () => dialog.showMessageBox(win, { type: 'info', title: 'just_bi', message: 'just_bi ' + app.getVersion(), detail: 'Power BI-style reports from CSV files.' }) }] }];
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1480, height: 940, minWidth: 980, minHeight: 640, title: 'just_bi', backgroundColor: '#e4e7ed', autoHideMenuBar: true,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  win.loadFile(path.join(__dirname, 'app', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('did-finish-load', () => {
    const f = pendingPath || fileArg(process.argv.slice(1)); pendingPath = null; if (f) openPath(f);
    if (process.env.JUSTBI_SMOKE) smoke();
  });
  buildMenu();
}

// Headless check used in development: screenshot + PDF, then quit.
async function smoke() {
  await new Promise(r => setTimeout(r, 2500));
  const out = process.env.JUSTBI_SMOKE;
  const img = await win.webContents.capturePage();
  await fs.writeFile(path.join(out, 'electron.png'), img.toPNG());
  const step = async (name, js) => { const r = await Promise.race([win.webContents.executeJavaScript(js).catch(e => 'error ' + e.message), new Promise(r => setTimeout(() => r('timeout'), 8000))]); await fs.appendFile(path.join(out, 'electron-checks.txt'), name + ': ' + r + '\n'); };
  await step('source', "appSource().then(s=>s?s.css.length+' css, '+s.js.length+' js':'null')");
  await step('report', "(async()=>{setView('report');render();await new Promise(r=>setTimeout(r,800));return R.view+' '+document.querySelectorAll('#canvas .vis').length+' visuals'})()");
  await step('readFile', "justbiNative.readFile('/tmp/t/smoke.csv').then(r=>r?r.name+' '+r.text.length+' chars':'null')");
  await step('server', "srvApi('http://localhost:8790',null,'/api/info').then(r=>JSON.stringify(r)).catch(e=>'error '+e.message)");
  await step('copy', "(async()=>{const el=[...document.querySelectorAll('#canvas .vis')].find(x=>x.dataset.id==='p1');const r=el.getBoundingClientRect();return justbiNative.copyImage({x:r.left,y:r.top,width:r.width,height:r.height})})()");
  try { const items = await clipboard.read(); const it = items.find(x => x.types.includes('image/png')); const blob = it && await it.getType('image/png');
    await fs.appendFile(path.join(out, 'electron-checks.txt'), 'clipboard types ' + JSON.stringify(items.map(x => x.types)) + ' png bytes ' + (blob ? blob.size : 0) + '\n');
    if (blob) await fs.writeFile(path.join(out, 'electron-clip.png'), Buffer.from(await blob.arrayBuffer()));
  } catch (e) { await fs.appendFile(path.join(out, 'electron-checks.txt'), 'clipboard read error ' + e.message + '\n'); }
  await win.webContents.executeJavaScript("document.querySelector('[data-c=\"mode:print\"]')?.click()");
  await new Promise(r => setTimeout(r, 1500));
  const pdf = await win.webContents.printToPDF({ pageSize: 'A4', landscape: true, printBackground: true, margins: { marginType: 'none' }, preferCSSPageSize: true });
  await fs.writeFile(path.join(out, 'electron.pdf'), pdf);
  app.quit();
}

ipcMain.handle('open-project', async () => {
  const r = await dialog.showOpenDialog(win, { filters: [{ name: 'just_bi project', extensions: ['justbi', 'gridline', 'json'] }], properties: ['openFile'] });
  if (r.canceled || !r.filePaths[0]) return null;
  const p = r.filePaths[0]; app.addRecentDocument(p);
  return { path: p, text: decode(await fs.readFile(p)) };
});
ipcMain.handle('save-project', async (e, { text, path: p, name }) => {
  if (!p) {
    const r = await dialog.showSaveDialog(win, { defaultPath: (name || 'project') + '.justbi', filters: [{ name: 'just_bi project', extensions: ['justbi'] }] });
    if (r.canceled || !r.filePath) return null; p = r.filePath;
  }
  await fs.writeFile(p, text, 'utf8'); app.addRecentDocument(p); return p;
});
ipcMain.handle('import-csv', async () => {
  const r = await dialog.showOpenDialog(win, { filters: [{ name: 'CSV files', extensions: ['csv', 'txt', 'tsv'] }], properties: ['openFile', 'multiSelections'] });
  if (r.canceled) return [];
  return Promise.all(r.filePaths.map(async p => ({ name: path.basename(p), path: p, text: decode(await fs.readFile(p)) })));
});
// Publish to a folder: pick the folder, then write the contents page, reports and data files into it.
ipcMain.handle('choose-folder', async (e, start) => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose the folder to publish to', defaultPath: start || undefined, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
});
ipcMain.handle('write-folder', async (e, { dir, files, clean }) => {
  dir = String(dir || ''); if (!dir) throw new Error('No folder chosen');
  const ok = n => /^(files\/)?[\w .()&,'-]{1,120}\.(html|js|txt)$/.test(n) && !n.includes('..');
  await fs.mkdir(path.join(dir, 'files'), { recursive: true });
  const names = new Set();
  for (const f of files) { if (!ok(f.name)) throw new Error('Unexpected file name ' + f.name); names.add(f.name); await fs.writeFile(path.join(dir, f.name), f.text, 'utf8'); }
  if (clean) for (const n of await fs.readdir(path.join(dir, 'files'))) if (/\.js$/.test(n) && !names.has('files/' + n)) await fs.unlink(path.join(dir, 'files', n)).catch(() => {});
  return { dir, count: files.length };
});
ipcMain.handle('open-path', async (e, p) => { if (p) await shell.openPath(String(p)); });
// Re-read a data file the user imported before (Refresh). Only plain data files.
ipcMain.handle('read-file', async (e, p) => {
  p = String(p || '');
  if (!/\.(csv|txt|tsv)$/i.test(p)) throw new Error('Only data files can be refreshed');
  try { return { name: path.basename(p), path: p, text: decode(await fs.readFile(p)) }; } catch (err) { return null; }
});
ipcMain.handle('save-file', async (e, { name, text, ext }) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: name, filters: [{ name: String(ext || 'file').toUpperCase(), extensions: [ext || '*'] }] });
  if (r.canceled || !r.filePath) return null; await fs.writeFile(r.filePath, text, 'utf8'); return r.filePath;
});
ipcMain.handle('export-pdf', async (e, { paper, landscape, name }) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: (name || 'report') + '.pdf', filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (r.canceled || !r.filePath) return null;
  const data = await win.webContents.printToPDF({ pageSize: paper === 'Letter' ? 'Letter' : 'A4', landscape: !!landscape, printBackground: true, margins: { marginType: 'none' }, preferCSSPageSize: true });
  await fs.writeFile(r.filePath, data); shell.openPath(r.filePath); return r.filePath;
});
ipcMain.on('set-title', (e, t) => { if (win) win.setTitle(String(t)); });
// Copy part of the page (a visual) to the clipboard as an image.
ipcMain.handle('copy-image', async (e, r) => {
  const z = win.webContents.getZoomFactor();
  const img = await win.webContents.capturePage({ x: Math.round(r.x * z), y: Math.round(r.y * z), width: Math.max(1, Math.round(r.width * z)), height: Math.max(1, Math.round(r.height * z)) });
  if (img.isEmpty()) return false;
  if (typeof clipboard.writeImage === 'function') clipboard.writeImage(img); // older Electron
  else await clipboard.write([new electron.ClipboardItem({ 'image/png': new Blob([img.toPNG()], { type: 'image/png' }) })]);
  return true;
});
// Read one of the app's own files (used to build a standalone published web page).
ipcMain.handle('read-app-file', async (e, rel) => {
  const base = path.join(__dirname, 'app');
  const p = path.normalize(path.join(base, String(rel).split('?')[0].replace(/^\.?[\\/]/, '')));
  if (!p.startsWith(base + path.sep)) throw new Error('Not an app file');
  return fs.readFile(p, 'utf8');
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (e, argv) => {
    if (!win) return; if (win.isMinimized()) win.restore(); win.focus();
    const f = fileArg(argv); if (f) openPath(f);
  });
  app.on('open-file', (e, p) => { e.preventDefault(); if (win) openPath(p); else pendingPath = p; });
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
