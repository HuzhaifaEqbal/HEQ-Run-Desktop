const { contextBridge, ipcRenderer } = require('electron');

// The window gets these few calls and nothing else from the computer.
contextBridge.exposeInMainWorld('heq', {
  status: () => ipcRenderer.invoke('auth:status'),
  signIn: () => ipcRenderer.invoke('auth:start'),
  signOut: () => ipcRenderer.invoke('auth:signout'),
  project: () => ipcRenderer.invoke('project:get'),
  chooseProject: () => ipcRenderer.invoke('project:choose'),
  openProject: (dir) => ipcRenderer.invoke('project:open', dir),
  recentProjects: () => ipcRenderer.invoke('projects:recent'),
  chats: () => ipcRenderer.invoke('chats:list'),
  saveChat: (steps) => ipcRenderer.invoke('chats:save', steps),
  openChat: (id) => ipcRenderer.invoke('chats:open', id),
  deleteChat: (id) => ipcRenderer.invoke('chats:delete', id),
  reveal: (relative) => ipcRenderer.invoke('project:reveal', relative),
  openPage: (relative) => ipcRenderer.invoke('project:openPage', relative),
  models: () => ipcRenderer.invoke('agent:models'),
  credits: () => ipcRenderer.invoke('credits:get'),
  send: (text, model, choice) => ipcRenderer.invoke('agent:send', text, model, choice),
  recipes: () => ipcRenderer.invoke('recipes:list'),
  readRecipe: (name) => ipcRenderer.invoke('recipes:read', name),
  saveRecipe: (recipe, previousName) => ipcRenderer.invoke('recipes:save', recipe, previousName),
  deleteRecipe: (name) => ipcRenderer.invoke('recipes:delete', name),
  openRecipesFolder: () => ipcRenderer.invoke('recipes:folder'),
  reset: () => ipcRenderer.invoke('agent:reset'),
  onAuth: (listener) => ipcRenderer.on('auth:changed', (event, payload) => listener(payload)),
  onAgent: (listener) => ipcRenderer.on('agent:event', (event, payload) => listener(payload)),
});
