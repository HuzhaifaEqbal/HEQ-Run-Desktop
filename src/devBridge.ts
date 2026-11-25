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
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 760" width="420" height="760">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0b0b0f"/><stop offset="100%" stop-color="#131318"/></linearGradient>
        </defs>
        <rect width="420" height="760" fill="url(#bg)"/>
        <rect x="16" y="16" width="388" height="44" rx="12" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.1)"/>
        <circle cx="38" cy="38" r="5" fill="#46c989"/>
        <rect x="54" y="31" width="110" height="14" rx="5" fill="rgba(255,255,255,0.2)"/>
        <rect x="316" y="27" width="74" height="22" rx="11" fill="#ffffff"/>
        <text x="353" y="42" text-anchor="middle" fill="#09090b" font-family="sans-serif" font-size="11" font-weight="600">ابدأ الآن</text>

        <text x="210" y="114" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="700">HEQ Run Web App</text>
        <text x="210" y="142" text-anchor="middle" fill="rgba(255,255,255,0.58)" font-family="sans-serif" font-size="12">معاينة حية بملء الارتفاع داخل لوحة المتصفح</text>

        <rect x="20" y="172" width="380" height="118" rx="14" fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.12)"/>
        <rect x="36" y="192" width="120" height="12" rx="4" fill="rgba(255,255,255,0.85)"/>
        <rect x="36" y="216" width="340" height="9" rx="4" fill="rgba(255,255,255,0.18)"/>
        <rect x="36" y="234" width="280" height="9" rx="4" fill="rgba(255,255,255,0.14)"/>
        <rect x="36" y="256" width="96" height="20" rx="10" fill="rgba(255,255,255,0.12)"/>

        <rect x="20" y="308" width="182" height="126" rx="14" fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.1)"/>
        <rect x="36" y="328" width="84" height="11" rx="4" fill="rgba(255,255,255,0.8)"/>
        <rect x="36" y="352" width="144" height="8" rx="4" fill="rgba(255,255,255,0.16)"/>
        <rect x="36" y="368" width="118" height="8" rx="4" fill="rgba(255,255,255,0.12)"/>
        <text x="36" y="414" fill="#46c989" font-family="monospace" font-size="18" font-weight="700">99.9%</text>

        <rect x="218" y="308" width="182" height="126" rx="14" fill="rgba(255,255,255,0.035)" stroke="rgba(255,255,255,0.1)"/>
        <rect x="234" y="328" width="92" height="11" rx="4" fill="rgba(255,255,255,0.8)"/>
        <rect x="234" y="352" width="144" height="8" rx="4" fill="rgba(255,255,255,0.16)"/>
        <rect x="234" y="368" width="110" height="8" rx="4" fill="rgba(255,255,255,0.12)"/>
        <text x="234" y="414" fill="#ffffff" font-family="monospace" font-size="18" font-weight="700">18/18</text>

        <rect x="20" y="452" width="380" height="156" rx="14" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.1)"/>
        <rect x="36" y="472" width="140" height="11" rx="4" fill="rgba(255,255,255,0.72)"/>
        <rect x="36" y="498" width="348" height="32" rx="8" fill="rgba(255,255,255,0.04)" stroke="rgba(255,255,255,0.08)"/>
        <text x="50" y="518" fill="rgba(255,255,255,0.72)" font-family="monospace" font-size="11">[1] button "ابدأ الآن"  •  [2] input "بحث"</text>
        <rect x="36" y="542" width="348" height="46" rx="8" fill="rgba(0,0,0,0.45)" stroke="rgba(255,255,255,0.08)"/>
        <text x="50" y="569" fill="#46c989" font-family="monospace" font-size="11">✓ localhost:3000 (200 OK) — 0 errors</text>

        <rect x="20" y="626" width="380" height="114" rx="14" fill="rgba(255,255,255,0.025)" stroke="rgba(255,255,255,0.08)"/>
        <rect x="36" y="646" width="160" height="10" rx="4" fill="rgba(255,255,255,0.5)"/>
        <rect x="36" y="668" width="340" height="8" rx="4" fill="rgba(255,255,255,0.12)"/>
        <rect x="36" y="686" width="290" height="8" rx="4" fill="rgba(255,255,255,0.1)"/>
        <rect x="36" y="708" width="120" height="14" rx="7" fill="rgba(255,255,255,0.14)"/>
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
      result: {
        url: 'http://localhost:3000',
        title: 'HEQ Run App — Local Preview',
        consoleErrors: 0,
        video:
          'data:image/svg+xml;utf8,' +
          encodeURIComponent(
            `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="640">
              <defs><linearGradient id="vbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#141418"/><stop offset="100%" stop-color="#070709"/></linearGradient></defs>
              <rect width="360" height="640" fill="url(#vbg)"/>
              <circle cx="180" cy="240" r="56" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.22)"/>
              <polygon points="168,218 206,240 168,262" fill="#ffffff"/>
              <text x="180" y="346" text-anchor="middle" fill="#ffffff" font-family="sans-serif" font-size="22" font-weight="600">HEQ Motion 9:16</text>
              <text x="180" y="378" text-anchor="middle" fill="rgba(255,255,255,0.55)" font-family="monospace" font-size="13">00:30 • 1080×1920</text>
              <rect x="28" y="592" width="304" height="5" rx="3" fill="rgba(255,255,255,0.16)"/>
              <rect x="28" y="592" width="132" height="5" rx="3" fill="#ffffff"/>
            </svg>`
          ),
      },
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

  // Shows the HEQ Link publish confirmation card for visual testing: run __heqDevPublish() in the console.
  (window as any).__heqDevPublish = () => {
    emitAgent({ type: 'text', text: 'جهّزت منشوراً عن الفيديو الجديد على HEQ Link، راجعه وأكّد النشر.' });
    emitAgent({
      type: 'confirm_publish',
      draft: {
        id: 'demo-publish',
        kind: 'video',
        content: 'بتسمع التلاوة وبتضيع وين وصل القارئ؟ 📖\nبـHEQ Werdk الآية اللي عم تنقرأ بتنظلل قدامك، آية بآية 🤍',
        image_paths: [],
        video_path: 'renders/launch-demo.mp4',
      },
    });
  };

  (window as any).heq = {
    status: async () => ({
      signedIn: true,
      appVersion: '0.4.3',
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
      heqLinkPublish: { remainingToday: 4, dailyLimit: 5, scheduleMode: 'manual' },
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
