const { contextBridge, ipcRenderer } = require('electron');

// The window gets these few calls and nothing else from the computer.
contextBridge.exposeInMainWorld('heq', {
  status: () => ipcRenderer.invoke('auth:status'),
  signIn: (options) => ipcRenderer.invoke('auth:start', options),
  signOut: () => ipcRenderer.invoke('auth:signout'),
  switchAccount: () => ipcRenderer.invoke('auth:switchAccount'),
  project: () => ipcRenderer.invoke('project:get'),
  chooseProject: () => ipcRenderer.invoke('project:choose'),
  openProject: (dir) => ipcRenderer.invoke('project:open', dir),
  recentProjects: () => ipcRenderer.invoke('projects:recent'),
  chats: () => ipcRenderer.invoke('chats:list'),
  saveChat: (steps, asRun) => ipcRenderer.invoke('chats:save', steps, Boolean(asRun)),
  resumeRun: () => ipcRenderer.invoke('chats:resume'),
  detachChat: () => ipcRenderer.invoke('chats:detach'),
  openChat: (id) => ipcRenderer.invoke('chats:open', id),
  deleteChat: (id) => ipcRenderer.invoke('chats:delete', id),
  reveal: (relative) => ipcRenderer.invoke('project:reveal', relative),
  readFile: (relative) => ipcRenderer.invoke('project:readFile', relative),
  pickAttachments: () => ipcRenderer.invoke('project:pickAttachments'),
  openPage: (relative) => ipcRenderer.invoke('project:openPage', relative),
  probeMedia: (relative) => ipcRenderer.invoke('media:probe', relative),
  makeContactSheet: (relative, options) => ipcRenderer.invoke('media:contactSheet', relative, options),
  cutVideoClip: (relative, options) => ipcRenderer.invoke('media:cutClip', relative, options),
  mapProject: () => ipcRenderer.invoke('project:map'),
  lmPickMedia: () => ipcRenderer.invoke('lightmotion:pickMedia'),
  lmProbeFile: (filePath) => ipcRenderer.invoke('lightmotion:probeFile', filePath),
  lmIdentityGet: () => ipcRenderer.invoke('lightmotion:identityGet'),
  lmIdentitySave: (identity) => ipcRenderer.invoke('lightmotion:identitySave', identity),
  lmIngest: (payload) => ipcRenderer.invoke('lightmotion:ingest', payload),
  lmPlan: (payload) => ipcRenderer.invoke('lightmotion:plan', payload),
  lmHighlights: (payload) => ipcRenderer.invoke('lightmotion:highlights', payload),
  lmAyah: (surah, ayah) => ipcRenderer.invoke('lightmotion:ayah', surah, ayah),
  lmTutorialPrepare: (filePath) => ipcRenderer.invoke('lightmotion:tutorialPrepare', filePath),
  lmCutClip: (payload) => ipcRenderer.invoke('lightmotion:cutClip', payload),
  lmRenderLocal: (payload) => ipcRenderer.invoke('lightmotion:renderLocal', payload),
  onLmProgress: (listener) => {
    const wrapped = (_event, payload) => listener(payload);
    ipcRenderer.on('lightmotion:renderProgress', wrapped);
    return () => ipcRenderer.removeListener('lightmotion:renderProgress', wrapped);
  },
  models: () => ipcRenderer.invoke('agent:models'),
  stt: (payload) => ipcRenderer.invoke('agent:stt', payload),
  live: (payload) => ipcRenderer.invoke('agent:live', payload),
  // Real-time live voice in the floating window.
  liveOpen: (voice) => ipcRenderer.invoke('live:open', voice),
  liveClose: () => ipcRenderer.invoke('live:close'),
  liveToken: (voice) => ipcRenderer.invoke('live:token', voice),
  liveMinute: () => ipcRenderer.invoke('live:minute'),
  openPermissions: () => ipcRenderer.invoke('open:permissions'),
  gmailStatus: () => ipcRenderer.invoke('gmail:status'),
  gmailConnect: () => ipcRenderer.invoke('gmail:connect'),
  gmailDisconnect: () => ipcRenderer.invoke('gmail:disconnect'),
  decideEmail: (id, decision) => ipcRenderer.invoke('email:decide', id, decision),
  setOpenAlways: (kind, on) => ipcRenderer.invoke('open:setAlways', kind, on),
  liveTask: (task) => ipcRenderer.send('live:task', task),
  liveStopAgent: () => ipcRenderer.send('live:stopAgent'),
  liveAgentUpdate: (update) => ipcRenderer.send('live:agent', update),
  liveShowApp: () => ipcRenderer.send('live:showApp'),
  // Phone remote: the switch in Settings, and its live state (on, connected).
  remoteGet: () => ipcRenderer.invoke('remote:get'),
  remoteSet: (on) => ipcRenderer.invoke('remote:set', on),
  onRemote: (callback) => {
    const wrapped = (_event, data) => callback(data);
    ipcRenderer.on('remote:state', wrapped);
    return () => ipcRenderer.removeListener('remote:state', wrapped);
  },
  onLive: (channel, callback) => {
    if (!['live:task', 'live:stopAgent', 'live:agent', 'live:closed', 'live:confirm', 'live:confirmDone', 'live:email', 'live:emailDone'].includes(channel)) return () => {};
    const wrapped = (_event, data) => callback(data);
    ipcRenderer.on(channel, wrapped);
    return () => ipcRenderer.removeListener(channel, wrapped);
  },
  tts: (payload) => ipcRenderer.invoke('agent:tts', payload),
  credits: () => ipcRenderer.invoke('credits:get'),
  syncHeqLink: () => ipcRenderer.invoke('heqlink:sync'),
  shareVideoToHeqLink: (relative, options) => ipcRenderer.invoke('heqlink:shareVideo', relative, options),
  agentPosts: () => ipcRenderer.invoke('heqlink:agentPosts'),
  confirmPublish: (id, decision) => ipcRenderer.invoke('heqlink:confirmPublish', id, decision),
  confirmCommand: (id, decision) => ipcRenderer.invoke('agent:confirmCommand', id, decision),
  abort: () => ipcRenderer.invoke('agent:abort'),
  browserOpen: (url) => ipcRenderer.invoke('browser:open', url),
  browserShow: () => ipcRenderer.invoke('browser:show'),
  browserClose: () => ipcRenderer.invoke('browser:close'),
  browserPick: () => ipcRenderer.invoke('browser:pick'),
  runTerminal: (command, cwd) => ipcRenderer.invoke('terminal:run', command, cwd),
  abortTerminal: () => ipcRenderer.invoke('terminal:abort'),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  send: (text, model, choice) => ipcRenderer.invoke('agent:send', text, model, choice),
  recipes: () => ipcRenderer.invoke('recipes:list'),
  readRecipe: (name) => ipcRenderer.invoke('recipes:read', name),
  saveRecipe: (recipe, previousName) => ipcRenderer.invoke('recipes:save', recipe, previousName),
  deleteRecipe: (name) => ipcRenderer.invoke('recipes:delete', name),
  openRecipesFolder: () => ipcRenderer.invoke('recipes:folder'),
  reset: () => ipcRenderer.invoke('agent:reset'),
  onAuth: (listener) => ipcRenderer.on('auth:changed', (event, payload) => listener(payload)),
  onAuthEvent: (listener) => ipcRenderer.on('auth:event', (event, payload) => listener(payload)),
  onAgent: (listener) => ipcRenderer.on('agent:event', (event, payload) => listener(payload)),
  onBrowser: (listener) => ipcRenderer.on('browser:state', (event, payload) => listener(payload)),
  onTerminal: (listener) => ipcRenderer.on('terminal:event', (event, payload) => listener(payload)),
});
