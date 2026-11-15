import { useEffect, useState } from 'react';

type Chat = { id: string; title: string; updated: number; count: number };
type Recent = { dir: string; name: string; opened: number };

const when = (time: number) =>
  new Date(time).toLocaleString('ar', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Past conversations of the open project, and the projects opened before. Written straight on the page.
export function History({ projectName, projectDir, onOpenChat, onOpenProject }: { projectName: string; projectDir: string; onOpenChat: (id: string) => void; onOpenProject: (dir: string) => void }) {
  const [chats, setChats] = useState<Chat[]>([]);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [confirm, setConfirm] = useState('');

  useEffect(() => {
    window.heq.chats().then(setChats);
    window.heq.recentProjects().then(setRecent);
  }, [projectDir]);

  const remove = async (id: string) => {
    if (confirm !== id) return setConfirm(id);
    setConfirm('');
    setChats(await window.heq.deleteChat(id));
  };

  return (
    <div className="page account-page">
      <h1>
        المحادثات <span className="gradient">والمشاريع</span>
      </h1>

      <section className="account-block">
        <div>
          <h2 className="section-title">محادثات «{projectName}»</h2>
          <p className="muted small">كل محادثة بتنحفظ جوّا مجلد مشروعها، وبتكمل منها من وين وقفت.</p>
        </div>
        <div className="skill-list">
          {!chats.length && <p className="muted small">ما في محادثات محفوظة بهالمشروع لسا.</p>}
          {chats.map((chat) => (
            <div key={chat.id} className="skill-row">
              <button className="history-open" onClick={() => onOpenChat(chat.id)}>
                <span className="history-title">{chat.title}</span>
                <span className="muted small">
                  {when(chat.updated)} · {chat.count} رسالة منك
                </span>
              </button>
              <div className="skill-actions">
                <button className="link" onClick={() => onOpenChat(chat.id)}>
                  كمّل
                </button>
                <button className="link danger-text" onClick={() => remove(chat.id)} onBlur={() => setConfirm('')}>
                  {confirm === chat.id ? 'متأكد؟ اكبس كمان مرة' : 'حذف'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="account-block">
        <h2 className="section-title">المشاريع</h2>
        <div className="skill-list">
          {recent.map((item) => (
            <div key={item.dir} className="skill-row">
              <button className="history-open" onClick={() => onOpenProject(item.dir)} disabled={item.dir === projectDir}>
                <span className="history-title">
                  {item.name} {item.dir === projectDir && <span className="tag">مفتوح هلق</span>}
                </span>
                <span className="muted small history-path">{item.dir}</span>
              </button>
              {item.dir !== projectDir && (
                <div className="skill-actions">
                  <button className="link" onClick={() => onOpenProject(item.dir)}>
                    افتح
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
