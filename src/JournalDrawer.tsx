import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  JOURNAL_LIMITS, SECTION_COLORS, countWords, createPage, createSection, htmlToText, sanitizeHtml,
  type Journal, type JournalPage, type JournalSection,
} from './journal';
import ConfirmButton from './ConfirmButton';
import './journalDrawer.css';

type Props = {
  characterName: string;
  journal: Journal;
  onChange: (next: Journal) => void;
  onClose: () => void;
};

const shortDate = (time: number) => new Date(time).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
const longStamp = (time: number) => {
  const date = new Date(time);
  return `${date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}, ${date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
};

export default function JournalDrawer({ characterName, journal, onChange, onClose }: Props) {
  const [search, setSearch] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [freshPageId, setFreshPageId] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  const cancelRename = useRef(false);

  const section = journal.sections.find((item) => item.id === journal.activeSectionId) ?? journal.sections[0];
  const page = section.pages.find((item) => item.id === journal.activePageId) ?? section.pages[0] ?? null;
  const totalPages = journal.sections.reduce((total, item) => total + item.pages.length, 0);

  // Latest values for the long-lived key listener below, so it never re-subscribes (and never steals focus).
  const latest = useRef({ onClose, menuOpen, renamingId, editing });
  latest.current = { onClose, menuOpen, renamingId, editing };

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (latest.current.renamingId) return;
      if (latest.current.menuOpen) setMenuOpen(false);
      else if (latest.current.editing) setEditing(false);
      else latest.current.onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus?.();
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!toolsRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [menuOpen]);

  const query = search.trim().toLowerCase();
  const results = useMemo(() => {
    if (!query) return [];
    return journal.sections.flatMap((item) => item.pages
      .filter((entry) => entry.title.toLowerCase().includes(query) || entry.summary.toLowerCase().includes(query) || htmlToText(entry.body).toLowerCase().includes(query))
      .map((entry) => ({ section: item, page: entry })));
  }, [journal.sections, query]);

  /* ----- changes ----- */
  const patchSection = (id: string, patch: Partial<JournalSection>) =>
    onChange({ ...journal, sections: journal.sections.map((item) => (item.id === id ? { ...item, ...patch } : item)) });
  const select = (sectionId: string, pageId: string | null) =>
    onChange({ ...journal, activeSectionId: sectionId, activePageId: pageId });

  const addSection = () => {
    if (journal.sections.length >= JOURNAL_LIMITS.sections) return;
    const next = createSection(journal.sections.length);
    onChange({ ...journal, sections: [...journal.sections, next], activeSectionId: next.id, activePageId: null });
    setSearch('');
    setEditing(false);
    setRenamingId(next.id);
  };
  const finishRename = (target: JournalSection, value: string) => {
    if (cancelRename.current) { cancelRename.current = false; return; }
    setRenamingId(null);
    const name = value.trim().slice(0, JOURNAL_LIMITS.name);
    if (name && name !== target.name) patchSection(target.id, { name });
  };
  const deleteSection = () => {
    if (journal.sections.length <= 1) return;
    const index = journal.sections.findIndex((item) => item.id === section.id);
    const sections = journal.sections.filter((item) => item.id !== section.id);
    onChange({ sections, activeSectionId: sections[Math.max(0, index - 1)].id, activePageId: null });
    setMenuOpen(false);
  };

  const addPage = () => {
    if (section.pages.length >= JOURNAL_LIMITS.pages) return;
    const next = createPage();
    onChange({
      ...journal,
      sections: journal.sections.map((item) => (item.id === section.id ? { ...item, pages: [...item.pages, next] } : item)),
      activePageId: next.id,
    });
    setSearch('');
    setFreshPageId(next.id);
    setEditing(true);
  };
  const patchPage = (id: string, patch: Partial<Pick<JournalPage, 'title' | 'summary' | 'body'>>) =>
    onChange({
      ...journal,
      sections: journal.sections.map((item) => (item.id === section.id
        ? { ...item, pages: item.pages.map((entry) => (entry.id === id ? { ...entry, ...patch, updatedAt: Date.now() } : entry)) }
        : item)),
    });
  const deletePage = (target: JournalPage) => {
    const pages = section.pages.filter((entry) => entry.id !== target.id);
    onChange({
      ...journal,
      sections: journal.sections.map((item) => (item.id === section.id ? { ...item, pages } : item)),
      activePageId: null,
    });
    setEditing(false);
  };

  const listing = query
    ? results.map(({ section: owner, page: entry }) => ({ owner, entry }))
    : section.pages.map((entry) => ({ owner: section, entry }));

  return (
    <div className="inventory-scrim" onMouseDown={onClose}>
      <aside className="inventory-drawer jr-drawer" role="dialog" aria-modal="true" aria-label="Character journal"
        onMouseDown={(event) => event.stopPropagation()}>
        <header className="inventory-drawer-header">
          <div>
            <small>CHARACTER JOURNAL</small>
            <h2>Journal</h2>
            <p>{characterName || 'Unnamed character'} · {totalPages} {totalPages === 1 ? 'page' : 'pages'} in {journal.sections.length} {journal.sections.length === 1 ? 'section' : 'sections'}</p>
          </div>
          <button type="button" ref={closeRef} className="inventory-close" aria-label="Close journal" onClick={onClose}>×</button>
        </header>

        <div className="jr-tabs-row">
          <div className="jr-tabs" role="tablist" aria-label="Sections">
            {journal.sections.map((item) => {
              const active = item.id === section.id;
              return (
                <div key={item.id} className={`jr-tab jr-color-${item.color}${active ? ' active' : ''}`}>
                  {renamingId === item.id ? (
                    <input className="jr-tab-input" autoFocus defaultValue={item.name} maxLength={JOURNAL_LIMITS.name}
                      aria-label="Section name" onFocus={(event) => event.currentTarget.select()}
                      onBlur={(event) => finishRename(item, event.currentTarget.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') event.currentTarget.blur();
                        if (event.key === 'Escape') { event.stopPropagation(); cancelRename.current = true; setRenamingId(null); }
                      }} />
                  ) : (
                    <button type="button" role="tab" aria-selected={active} className="jr-tab-label"
                      onClick={() => { setSearch(''); select(item.id, null); setMenuOpen(false); setEditing(false); }}
                      onDoubleClick={() => { select(item.id, null); setEditing(false); setRenamingId(item.id); }}
                      title="Double-click to rename">
                      {item.name}<small>{item.pages.length}</small>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <div className="jr-tools custom-card-menu-wrap" ref={toolsRef}>
            <button type="button" className="jr-tool" onClick={addSection} disabled={journal.sections.length >= JOURNAL_LIMITS.sections}
              title="Add section" aria-label="Add section">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg><span>Section</span>
            </button>
            <button type="button" className={`jr-tool${menuOpen ? ' on' : ''}`} aria-haspopup="menu" aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)} title="Section options" aria-label="Section options">
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5.5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="18.5" cy="12" r="1.4" /></svg>
            </button>
            {menuOpen && <div className="custom-card-menu jr-section-menu" role="menu" aria-label={`Options for ${section.name}`}>
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setRenamingId(section.id); }}>
                <span className="custom-card-menu-symbol"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /></svg></span>
                <span>Rename section</span>
              </button>
              <div className="jr-swatches" role="group" aria-label="Section color">
                {SECTION_COLORS.map((color) => (
                  <button key={color} type="button" className={`jr-swatch jr-color-${color}${section.color === color ? ' on' : ''}`}
                    aria-label={color} aria-pressed={section.color === color} title={color}
                    onClick={() => patchSection(section.id, { color })} />
                ))}
              </div>
              <ConfirmButton role="menuitem" className="danger" disabled={journal.sections.length <= 1}
                title={journal.sections.length <= 1 ? 'Keep at least one section' : undefined} onConfirm={deleteSection}
                armedLabel={section.pages.length ? `Click again to delete section and ${section.pages.length} ${section.pages.length === 1 ? 'note' : 'notes'}` : 'Click again to delete section'}
                armedContent={<><span className="custom-card-menu-symbol danger"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg></span><span>{section.pages.length ? `Click again: delete + ${section.pages.length} ${section.pages.length === 1 ? 'note' : 'notes'}` : 'Click again to delete'}</span></>}>
                <span className="custom-card-menu-symbol danger"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg></span>
                <span>Delete section</span>
              </ConfirmButton>
            </div>}
          </div>
        </div>

        <div className={`jr-main jr-color-${section.color}`}>
          {editing && page ? (
            <section className="jr-editor" aria-label="Page">
              <PageEditor key={page.id} page={page} fresh={freshPageId === page.id}
                onTitle={(title) => patchPage(page.id, { title })} onSummary={(summary) => patchPage(page.id, { summary })} onBody={(body) => patchPage(page.id, { body })}
                onDelete={() => deletePage(page)} onClose={() => setEditing(false)} />
            </section>
          ) : (
            <section className="jr-cards-view" aria-label="Notes">
              <div className="jr-cards-head">
                <input type="search" className="jr-search" placeholder="Search all notes…" value={search}
                  aria-label="Search all notes" onChange={(event) => setSearch(event.target.value)} />
                {!query && <button type="button" className="primary jr-add-page" onClick={addPage}
                  disabled={section.pages.length >= JOURNAL_LIMITS.pages}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>New note
                </button>}
              </div>
              {query && <p className="jr-result-count">{results.length} {results.length === 1 ? 'match' : 'matches'} across all sections</p>}
              <ul className="jr-cards">
                {listing.map(({ owner, entry }) => {
                  const words = countWords(htmlToText(entry.body));
                  return (
                    <li key={entry.id}>
                      <button type="button" className={`jr-card jr-color-${owner.color}`}
                        onClick={() => { select(owner.id, entry.id); setEditing(true); }}>
                        <span className="jr-card-fold" aria-hidden="true" />
                        <strong>{entry.title.trim() || 'Untitled note'}</strong>
                        {entry.summary && <span className="jr-card-summary">{entry.summary}</span>}
                        <small className="jr-card-meta">
                          {query && <span className="jr-card-section"><i className="jr-dot" />{owner.name}</span>}
                          <span>{shortDate(entry.updatedAt)}</span>
                          <span>{words} {words === 1 ? 'word' : 'words'}</span>
                        </small>
                      </button>
                    </li>
                  );
                })}
                {!query && section.pages.length > 0 && <li>
                  <button type="button" className="jr-card jr-card-new" onClick={addPage}
                    disabled={section.pages.length >= JOURNAL_LIMITS.pages}>
                    <span aria-hidden="true">+</span>New note
                  </button>
                </li>}
              </ul>
              {!listing.length && <div className="jr-editor-empty">
                <div className="jr-empty-mark">✎</div>
                <h3>{query ? 'Nothing matches' : `Start “${section.name}”`}</h3>
                <p>{query ? 'Try another word, or clear the search.' : 'Sessions, NPCs, clues, loot, a running to-do list: sections keep them apart, notes keep them tidy.'}</p>
                {!query && <button type="button" className="primary" onClick={addPage}>Add the first note</button>}
              </div>}
            </section>
          )}
        </div>
      </aside>
    </div>
  );
}

type Formats = { bold: boolean; italic: boolean; underline: boolean; strike: boolean; ul: boolean; ol: boolean; h2: boolean; h3: boolean };
const NO_FORMATS: Formats = { bold: false, italic: false, underline: false, strike: false, ul: false, ol: false, h2: false, h3: false };
const bodyIsEmpty = (html: string) => htmlToText(html) === '' && !/<li[\s>]/i.test(html);

function PageEditor({ page, fresh, onTitle, onSummary, onBody, onDelete, onClose }: {
  page: JournalPage; fresh: boolean; onTitle: (title: string) => void; onSummary: (summary: string) => void; onBody: (body: string) => void; onDelete: () => void; onClose: () => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const summaryRef = useRef<HTMLInputElement>(null);
  const [empty, setEmpty] = useState(() => bodyIsEmpty(page.body));
  const [formats, setFormats] = useState<Formats>(NO_FORMATS);

  // The body is uncontrolled (so the caret never jumps): it is filled once per page, then only read from.
  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.innerHTML = sanitizeHtml(page.body);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (fresh) titleRef.current?.focus(); }, [fresh]);

  const refreshFormats = () => {
    const element = bodyRef.current;
    const selection = window.getSelection();
    if (!element || !selection?.anchorNode || !element.contains(selection.anchorNode)) return;
    const state = (command: string) => { try { return document.queryCommandState(command); } catch { return false; } };
    let block = '';
    try { block = String(document.queryCommandValue('formatBlock')).toLowerCase(); } catch { /* unsupported */ }
    setFormats({
      bold: state('bold'), italic: state('italic'), underline: state('underline'), strike: state('strikeThrough'),
      ul: state('insertUnorderedList'), ol: state('insertOrderedList'), h2: block === 'h2', h3: block === 'h3',
    });
  };
  useEffect(() => {
    document.addEventListener('selectionchange', refreshFormats);
    return () => document.removeEventListener('selectionchange', refreshFormats);
  }, []);

  const emit = () => {
    const element = bodyRef.current;
    if (!element) return;
    setEmpty(!element.textContent?.trim() && !element.querySelector('li'));
    onBody(sanitizeHtml(element.innerHTML));
  };
  const run = (command: string, value?: string) => {
    const element = bodyRef.current;
    if (!element) return;
    element.focus();
    document.execCommand(command, false, value);
    emit();
    refreshFormats();
  };
  const tool = (label: string, command: string, active: boolean, content: React.ReactNode, onClick = () => run(command)) => (
    <button type="button" className={`jr-fmt${active ? ' on' : ''}`} aria-label={label} title={label} aria-pressed={active}
      onMouseDown={(event) => event.preventDefault()} onClick={onClick}>{content}</button>
  );

  const words = countWords(htmlToText(page.body));

  return (
    <div className="jr-page-editor">
      <div className="jr-editor-bar">
        <button type="button" className="jr-back" onClick={onClose} title="Close note (Esc)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>All notes
        </button>
        <button type="button" className="jr-close-note" onClick={onClose} aria-label="Close note" title="Close note (Esc)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>Close
        </button>
      </div>
      <div className="jr-title-row">
        <input ref={titleRef} className="jr-title" value={page.title} maxLength={JOURNAL_LIMITS.title}
          placeholder="Untitled page" aria-label="Page title" onChange={(event) => onTitle(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); summaryRef.current?.focus(); } }} />
        <ConfirmButton className="jr-delete" onConfirm={onDelete} title="Delete note" aria-label="Delete note" armedLabel="Click again to delete">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" /></svg>
        </ConfirmButton>
      </div>
      <div className="jr-summary-row">
        <input ref={summaryRef} className="jr-summary" value={page.summary} maxLength={JOURNAL_LIMITS.summary}
          placeholder="Short summary shown on the card (optional)" aria-label="Page summary"
          onChange={(event) => onSummary(event.target.value)}
          onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); bodyRef.current?.focus(); } }} />
        <span className="jr-summary-count" aria-hidden="true">{page.summary.length}/{JOURNAL_LIMITS.summary}</span>
      </div>
      <div className="jr-toolbar" role="toolbar" aria-label="Formatting">
        {tool('Heading', 'formatBlock', formats.h2, <b>H1</b>, () => run('formatBlock', formats.h2 ? 'div' : 'h2'))}
        {tool('Subheading', 'formatBlock', formats.h3, <b>H2</b>, () => run('formatBlock', formats.h3 ? 'div' : 'h3'))}
        <span className="jr-sep" />
        {tool('Bold (Ctrl+B)', 'bold', formats.bold, <b>B</b>)}
        {tool('Italic (Ctrl+I)', 'italic', formats.italic, <i>I</i>)}
        {tool('Underline (Ctrl+U)', 'underline', formats.underline, <u>U</u>)}
        {tool('Strikethrough', 'strikeThrough', formats.strike, <s>S</s>)}
        <span className="jr-sep" />
        {tool('Bulleted list', 'insertUnorderedList', formats.ul,
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11" /><circle cx="4.5" cy="6" r="1.2" /><circle cx="4.5" cy="12" r="1.2" /><circle cx="4.5" cy="18" r="1.2" /></svg>)}
        {tool('Numbered list', 'insertOrderedList', formats.ol,
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6h10M10 12h10M10 18h10M4 5l1.2-.8V9M3.6 14.2c.3-.8 2.4-.9 2.4.4 0 1-2.2 1.9-2.4 2.9H6.4" /></svg>)}
        {tool('Clear formatting', 'removeFormat', false,
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h10M10 5l-2 14M4 19h8M15 13l5 6M20 13l-5 6" /></svg>,
          () => { run('removeFormat'); run('formatBlock', 'div'); })}
      </div>
      <div className="jr-body-wrap">
        {empty && <div className="jr-placeholder" aria-hidden="true">Start writing…</div>}
        <div ref={bodyRef} className="jr-body" contentEditable role="textbox" aria-multiline="true" aria-label="Page content"
          spellCheck onInput={emit} onKeyUp={refreshFormats} onMouseUp={refreshFormats}
          onPaste={(event) => {
            event.preventDefault();
            const pasted = event.clipboardData.getData('text/plain');
            if (pasted) document.execCommand('insertText', false, pasted);
          }}
          onDrop={(event) => event.preventDefault()} />
      </div>
      <footer className="jr-foot">Edited {longStamp(page.updatedAt)} · {words} {words === 1 ? 'word' : 'words'} · Saved in this browser</footer>
    </div>
  );
}
