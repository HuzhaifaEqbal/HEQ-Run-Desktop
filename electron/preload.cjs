const { contextBridge, ipcRenderer } = require('electron');

// The window gets these few calls and nothing else from the computer.
contextBridge.exposeInMainWorld('heq', {
  status: () => ipcRenderer.invoke('auth:status'),
  signIn: () => ipcRenderer.invoke('auth:start'),
  signOut: () => ipcRenderer.invoke('auth:signout'),
  project: () => ipcRenderer.invoke('project:get'),
  chooseProject: () => ipcRenderer.invoke('project:choose'),
  reveal: (relative) => ipcRenderer.invoke('project:reveal', relative),
  openPage: (relative) => ipcRenderer.invoke('project:openPage', relative),
  models: () => ipcRenderer.invoke('agent:models'),
  credits: () => ipcRenderer.invoke('credits:get'),
  send: (text, model) => ipcRenderer.invoke('agent:send', text, model),
  reset: () => ipcRenderer.invoke('agent:reset'),
  onAuth: (listener) => ipcRenderer.on('auth:changed', (event, payload) => listener(payload)),
  onAgent: (listener) => ipcRenderer.on('agent:event', (event, payload) => listener(payload)),
});
