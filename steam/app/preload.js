// Lo que el juego puede pedirle al programa. Sin nada de actualizaciones: en Steam las instala Steam (steam:true las oculta).
const { contextBridge, ipcRenderer } = require('electron');
const val = n => { const a = process.argv.find(x => x.startsWith(n + '=')); return a ? a.slice(n.length + 1) : ''; };
const port = +val('--fn-port') || 0;
contextBridge.exposeInMainWorld('FN', {
  app: true, steam: true, port, home: port ? `http://127.0.0.1:${port}/` : null,
  media: c => ipcRenderer.invoke('fn-media', c), lan: () => ipcRenderer.invoke('fn-lan'), fs: () => ipcRenderer.invoke('fn-fs')
});
