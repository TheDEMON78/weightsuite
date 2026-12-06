// Pont minimal entre la page et Electron (contextIsolation) : seulement la recherche de mises à jour.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('weightsuiteBureau', {
  rechercherMisesAJour: () => ipcRenderer.invoke('maj:verifier'),
});
