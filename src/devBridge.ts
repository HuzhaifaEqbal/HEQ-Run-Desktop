// Browser-only development bridge when running `vite` outside Electron for local visual testing.
// Inside Electron, preload.cjs injects the real `window.heq`, so this module does nothing.

const SAMPLE_FILES: Record<string, string> = {
  'HEQ.md': `# HEQ Run Workspace Memory\n\n- Stack: TypeScript, React, Node.js, PostgreSQL\n- Style: Clean Modern Standard Arabic UI + Hybrid Adaptive Agent\n- Git Policy: Zero third-party Co-Authored-By trailers`,
  'server/providers.js': `export function classifyTurnComplexity(contents = []) {\n  const deepSignals = [/refactor|debug|terminal|architecture|برمج|طرفية/i];\n  const last = contents.at(-1)?.parts?.map((p) => p.text || '').join(' ') || '';\n  return deepSignals.some((re) => re.test(last))\n    ? { tier: 'pro', reason: 'complex_engineering' }\n    : { tier: 'fast', reason: 'quick_turn' };\n}`,
  'src/App.tsx': `export function App() {\n  // Split workspace: Explorer | Chat + Composer | Live Preview / Code / Terminal / Tasks\n  return <div className="shell">HEQ Run Hybrid Agent</div>;\n}`,
  'package.json': `{\n  "name": "heq-run-workspace",\n  "version": "0.4.0",\n  "scripts": {\n    "dev": "vite",\n    "test": "node test_heq_link_integration.mjs",\n    "build": "tsc --noEmit && vite build"\n  }\n}`,
  'sites/launch/index.html': `<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0a0b16;color:#f5f4ff;font-family:system-ui;text-align:center}.card{padding:28px;border-radius:20px;border:1px solid rgba(157,147,255,.35);background:rgba(255,255,255,.05);max-width:300px}h2{margin:0 0 8px;background:linear-gradient(90deg,#bdb6ff,#7ee3f0);-webkit-background-clip:text;color:transparent}</style></head><body><div class="card"><h2>HEQ Run Studio</h2><p style="opacity:.75;font-size:13px">معاينة حية لمشروع الويب مباشرة بجانب المحادثة والطرفية.</p></div></body></html>`,
};

export function installDevBridgeIfNeeded() {
  if (typeof window === 'undefined' || (window as any).heq) return;

  const agentListeners: ((event: any) => void)[] = [];
  const browserListeners: ((state: any) => void)[] = [];
  const terminalListeners: ((event: any) => void)[] = [];
  const emitAgent = (event: any) => agentListeners.forEach((fn) => fn(event));
  const emitBrowser = (state: any) => browserListeners.forEach((fn) => fn(state));
  const emitTerminal = (event: any) => terminalListeners.forEach((fn) => fn(event));

  const mockBrowserShot =
    'data:image/svg+xml;utf8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0b0c18"/><stop offset="100%" stop-color="#14132b"/></linearGradient>
          <linearGradient id="acc" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#9d93ff"/><stop offset="100%" stop-color="#4cd4e8"/></linearGradient>
        </defs>
        <rect width="800" height="520" fill="url(#bg)"/>
        <rect x="28" y="24" width="744" height="44" rx="12" fill="rgba(255,255,255,0.05)" stroke="rgba(255,255,255,0.1)"/>
        <circle cx="54" cy="46" r="6" fill="#5fd39a"/><rect x="74" y="38" width="140" height="16" rx="5" fill="rgba(255,255,255,0.18)"/>
        <rect x="650" y="34" width="102" height="24" rx="12" fill="url(#acc)"/>
        <rect x="200" y="112" width="400" height="28" rx="8" fill="url(#acc)" opacity="0.92"/>
        <rect x="240" y="156" width="320" height="14" rx="6" fill="rgba(255,255,255,0.22)"/>
        <rect x="44" y="214" width="224" height="136" rx="16" fill="rgba(255,255,255,0.04)" stroke="rgba(157,147,255,0.35)"/>
        <rect x="288" y="214" width="224" height="136" rx="16" fill="rgba(255,255,255,0.04)" stroke="rgba(76,212,232,0.35)"/>
        <rect x="532" y="214" width="224" height="136" rx="16" fill="rgba(255,255,255,0.04)" stroke="rgba(95,211,154,0.35)"/>
        <rect x="64" y="236" width="110" height="14" rx="5" fill="#cbc5ff"/>
        <rect x="64" y="264" width="176" height="10" rx="4" fill="rgba(255,255,255,0.16)"/>
        <rect x="308" y="236" width="120" height="14" rx="5" fill="#9cebf7"/>
        <rect x="308" y="264" width="176" height="10" rx="4" fill="rgba(255,255,255,0.16)"/>
        <rect x="552" y="236" width="118" height="14" rx="5" fill="#8ef0be"/>
        <rect x="552" y="264" width="176" height="10" rx="4" fill="rgba(255,255,255,0.16)"/>
        <rect x="44" y="376" width="712" height="110" rx="16" fill="rgba(10,11,20,0.8)" stroke="rgba(255,255,255,0.08)"/>
        <text x="68" y="412" fill="#5fd39a" font-family="monospace" font-size="14">✓ localhost:3000 loaded (200 OK) — 0 console errors</text>
        <text x="68" y="440" fill="#cbc5ff" font-family="monospace" font-size="13">[1] button "ابدأ الآن"   [2] input "ابحث في المشاريع"   [3] tab "اللوحة"</text>
      </svg>`
    );

  const mockProject = {
    dir: 'C:\\Users\\huzhaifa\\Projects\\HEQ-Run',
    name: 'HEQ-Run',
    files: [
      { path: 'HEQ.md', bytes: 210 },
      { path: 'package.json', bytes: 412 },
      { path: 'server/providers.js', bytes: 9840 },
      { path: 'server/desktop.js', bytes: 22100 },
      { path: 'server/index.js', bytes: 79360 },
      { path: 'src/App.tsx', bytes: 42150 },
      { path: 'src/styles.css', bytes: 28400 },
      { path: 'sites/launch/index.html', bytes: 1420 },
      { path: 'renders/launch-demo.mp4', bytes: 4812000 },
    ],
  };

  (window as any).__heqDevDemo = () => {
    emitAgent({
      type: 'text',
      text: 'سأفحص ملفات المشروع وأحدّث طبقة التوجيه الهجين ثم أشغّل الاختبارات عبر الطرفية. ويمكنك أيضاً تشغيل خادم التطوير مباشرة بالأمر التالي:\n\n```bash\nnpm run dev -- --port 3000\n```',
    });
    const id1 = 'demo-grep';
    emitAgent({ type: 'tool', id: id1, name: 'grep_search', args: { query: 'AGENT_MODELS', subdir: 'server' } });
    emitAgent({ type: 'tool_done', id: id1, result: { count: 4, matches: [{ file: 'server/desktop.js', line: 615, text: 'export const AGENT_MODELS = {' }] } });

    const id2 = 'demo-edit';
    emitAgent({ type: 'tool', id: id2, name: 'edit_file', args: { path: 'server/providers.js' } });
    emitAgent({
      type: 'tool_done',
      id: id2,
      result: {
        edited: 'server/providers.js',
        diff: {
          added: 6,
          removed: 2,
          lineStart: 32,
          preview: `  export function classifyTurnComplexity(contents = []) {\n-   return { tier: 'fast', reason: 'default' };\n+   const deepSignals = [/refactor|debug|terminal|برمج|طرفية/i];\n+   if (deepSignals.some((re) => re.test(text))) {\n+     return { tier: 'pro', reason: 'complex_engineering' };\n+   }\n+   return { tier: 'fast', reason: 'quick_turn' };\n  }`,
        },
      },
    });

    const id3 = 'demo-cmd';
    emitAgent({ type: 'tool', id: id3, name: 'run_command', args: { command: 'npm run typecheck && node test_heq_link_integration.mjs' } });
    emitAgent({ type: 'terminal', id: id3, chunk: '> heq-run@0.4.0 typecheck\n> tsc --noEmit\n✓ TypeScript check passed (0 errors)\n\n> Running HEQ integration suite...\n✓ 18/18 tests passed in 1.42s\n' });
    emitAgent({
      type: 'tool_done',
      id: id3,
      result: { command: 'npm run typecheck && node test_heq_link_integration.mjs', exitCode: 0, ok: true, durationMs: 1420, output: '✓ TypeScript check passed (0 errors)\n✓ 18/18 tests passed in 1.42s' },
    });

    const id4 = 'demo-browser-open';
    emitAgent({ type: 'tool', id: id4, name: 'browser_open', args: { url: 'http://localhost:3000' } });
    emitAgent({
      type: 'tool_done',
      id: id4,
      result: { url: 'http://localhost:3000', title: 'HEQ Run App — Local Preview', consoleErrors: 0 },
    });
    emitBrowser({
      open: true,
      url: 'http://localhost:3000',
      title: 'HEQ Run App — Local Preview',
      loading: false,
      consoleCount: 0,
      screenshot: mockBrowserShot,
    });

    const id5 = 'demo-live';
    emitAgent({ type: 'tool', id: id5, name: 'browser_snapshot', args: {} });
    emitAgent({ type: 'stage', id: id5, text: 'يقرأ المتصفح ويفحص عناصر الصفحة…' });
  };

  (window as any).heq = {
    status: async () => ({
      signedIn: true,
      appVersion: '0.4.0',
      server: 'https://heq-run-6hf7.onrender.com',
      motionReady: true,
      user: {
        name: 'حذيفة إقبال',
        email: 'huzhaifa@heq.run',
        heq_id: 'HEQ00772',
        heq_link_linked: true,
        heq_link_settings: { show_on_profile: true, share_to_link: true, notifications_in_link: true, agent_publish: true, agent_publish_direct: false },
      },
      usage: { plan: 'pro', limit: 250, used: 42, remaining: 208, bonus: 20, agentPostsDaily: 5, linkInsights: 'basic', agentPostMetrics: true, agentSchedule: 'manual' },
    }),
    signIn: async () => ({ code: 'K7M4P9Q2' }),
    signOut: async () => ({ signedIn: false }),
    switchAccount: async () => ({ code: 'K7M4P9Q2' }),
    project: async () => mockProject,
    chooseProject: async () => mockProject,
    openProject: async () => mockProject,
    recentProjects: async () => [{ dir: mockProject.dir, name: mockProject.name, opened: Date.now() }],
    chats: async () => [
      { id: 'c1', title: 'ترقية الوكيل الهجين وإضافة الطرفية', updated: Date.now() - 1800_000, count: 6 },
      { id: 'c2', title: 'بناء صفحة الهبوط ومعاينة الموشن', updated: Date.now() - 86400_000, count: 4 },
    ],
    saveChat: async () => {},
    openChat: async () => null,
    deleteChat: async () => [],
    reveal: async () => {},
    readFile: async (rel: string) => ({
      ok: true,
      path: rel,
      content: SAMPLE_FILES[rel] || `// محتوى الملف ${rel}\nexport const ready = true;\n`,
    }),
    openPage: async () => {},
    models: async () => ({
      plan: 'pro',
      limits: { context: 128000, session: 1000000 },
      models: [
        { id: 'auto', name: 'HEQ Auto', badge: 'تلقائي ذكي', description: 'يوازن تلقائياً بين السرعة والعمق حسب طبيعة المهمة وحجم المشروع', available: true },
        { id: 'pro', name: 'HEQ Pro', badge: 'عميق', description: 'تحليل أعمق للبرمجة المعقدة، أوامر الطرفية، والتخطيط المعماري الدقيق', available: true },
        { id: 'hybrid', name: 'HEQ Hybrid', badge: 'هجين متقدم', description: 'قدرة هجينة مضاعفة للمشاريع الثقيلة والمراجعة العميقة وإصلاح الأخطاء الصعبة', available: true },
        { id: 'lite', name: 'HEQ Lite', badge: 'سريع', description: 'استجابة فورية واقتصادية للتعديلات الخفيفة والأسئلة السريعة', available: true },
      ],
      plans: [
        { id: 'free', dailyCredits: 30, priceUsd: 0, ultra: false, context: 64000, session: 600000 },
        { id: 'pro', dailyCredits: 250, priceUsd: 7.99, ultra: true, context: 128000, session: 1000000 },
        { id: 'studio', dailyCredits: 700, priceUsd: 17.99, ultra: true, context: 256000, session: 3000000 },
      ],
    }),
    pickAttachments: async () => [
      {
        id: 'att-img-1',
        kind: 'image',
        name: 'ui-mockup.png',
        size: 184200,
        mimeType: 'image/png',
        previewUrl:
          'data:image/svg+xml;utf8,' +
          encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#9d93ff"/><stop offset="100%" stop-color="#4cd4e8"/></linearGradient></defs><rect width="120" height="120" rx="18" fill="#121224"/><rect x="16" y="20" width="88" height="18" rx="6" fill="url(#g)" opacity="0.9"/><rect x="16" y="48" width="52" height="48" rx="8" fill="#252442"/><rect x="74" y="48" width="30" height="48" rx="8" fill="#1d2b3a"/></svg>'
          ),
      },
      {
        id: 'att-file-1',
        kind: 'file',
        name: 'schema.sql',
        size: 4210,
        textContent: 'CREATE TABLE projects (id UUID PRIMARY KEY, name TEXT NOT NULL);',
      },
    ],
    credits: async () => ({
      usage: { plan: 'pro', limit: 250, used: 42, remaining: 208, bonus: 20 },
      costs: { videoPlan: 5 },
      plans: [
        { id: 'free', dailyCredits: 30, maxVideoSeconds: 30, maxImages: 3, exportRate: 1, watermark: true, priceUsd: 0 },
        { id: 'pro', dailyCredits: 250, maxVideoSeconds: 60, maxImages: 6, exportRate: 1, watermark: false, ultraModel: true, priceUsd: 7.99 },
        { id: 'studio', dailyCredits: 700, maxVideoSeconds: 120, maxImages: 10, exportRate: 1, watermark: false, ultraModel: true, priceUsd: 17.99 },
      ],
    }),
    syncHeqLink: async () => ({ ok: true }),
    shareVideoToHeqLink: async () => ({ ok: true }),
    agentPosts: async () => ({ posts: [] }),
    confirmPublish: async () => ({ ok: true }),
    confirmCommand: async () => ({ ok: true }),
    abort: async () => ({ ok: true }),
    browserOpen: async (url: string) => {
      emitBrowser({ open: true, url, title: url, loading: false, consoleCount: 0, screenshot: mockBrowserShot });
      return { ok: true, url, title: url };
    },
    browserShow: async () => ({ open: true }),
    browserClose: async () => {
      emitBrowser({ open: false, url: '', title: '', loading: false, consoleCount: 0, screenshot: '' });
      return { open: false };
    },
    runTerminal: async (command: string) => {
      const id = `term-${Date.now()}`;
      emitTerminal({ type: 'start', id, command });
      await new Promise((r) => setTimeout(r, 260));
      emitTerminal({ type: 'chunk', id, chunk: `> Executing: ${command}\n✓ Completed cleanly in 0.28s\n` });
      emitTerminal({ type: 'done', id, result: { command, exitCode: 0, ok: true, durationMs: 280, output: `> Executing: ${command}\n✓ Completed cleanly in 0.28s` } });
      return { ok: true, id };
    },
    abortTerminal: async () => ({ ok: true }),
    openExternal: async () => {},
    send: async (text: string) => {
      const id = `cmd-${Date.now()}`;
      emitAgent({ type: 'text', text: `فهمت طلبك: «${text}». سأفحص المشروع وأشغّل الأمر اللازم الآن.` });
      emitAgent({ type: 'tool', id, name: 'run_command', args: { command: 'git status --short && npm run typecheck' } });
      setTimeout(() => {
        emitAgent({ type: 'terminal', id, chunk: 'M src/App.tsx\nM src/styles.css\n✓ tsc --noEmit (0 errors)\n' });
        emitAgent({ type: 'tool_done', id, result: { exitCode: 0, ok: true, durationMs: 680, output: 'M src/App.tsx\nM src/styles.css\n✓ tsc --noEmit (0 errors)' } });
        emitAgent({ type: 'text', text: 'تم الفحص بنجاح بدون أي أخطاء. هل ننتقل إلى الخطوة التالية؟' });
        emitAgent({ type: 'done', project: mockProject });
      }, 650);
    },
    recipes: async () => [
      { name: 'clean-history', title: 'تنظيف سجل المشروع', description: 'يفحص سجل التعديلات ويتأكد من نظافته وخلوّه من أي بصمات خارجية', own: false },
      { name: 'code-review', title: 'مراجعة كود عميقة', description: 'يفحص الأمان والأداء واكتمال الاختبارات', own: false },
      { name: 'motion-launch', title: 'فيديو إطلاق منتج', description: 'ينشئ فيديو موشن سريع لمنتجك الجديد', own: true },
    ],
    readRecipe: async () => null,
    saveRecipe: async () => ({ name: 'custom' }),
    deleteRecipe: async () => ({}),
    openRecipesFolder: async () => {},
    reset: async () => {},
    onAuth: () => {},
    onAuthEvent: () => {},
    onAgent: (listener: (e: any) => void) => agentListeners.push(listener),
    onBrowser: (listener: (s: any) => void) => browserListeners.push(listener),
    onTerminal: (listener: (e: any) => void) => terminalListeners.push(listener),
  };
}
