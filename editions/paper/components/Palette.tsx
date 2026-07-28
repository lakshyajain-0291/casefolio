import { useEffect, useMemo, useRef, useState } from 'react';
import type { PortfolioContent } from '../../../shared/content';
import { EDITIONS, editionHref } from '../editions';
import type { Navigate } from '../route';

interface Command {
  id: string;
  label: string;
  group: string;
  run: () => void;
}

const typing = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return Boolean(el && (el.isContentEditable || /^(input|textarea|select)$/i.test(el.tagName)));
};

/**
 * A command line for readers who prefer the keyboard: ⌘K, Ctrl+K or "/" opens
 * it. Jump to a section or case study, copy the email, open the resume, or
 * switch to another edition. A native <dialog> keeps focus and Escape for free.
 */
export function Palette({
  content,
  sections,
  navigate,
}: {
  content: PortfolioContent;
  sections: { id: string; title: string }[];
  navigate: Navigate;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  const [at, setAt] = useState(0);
  const [note, setNote] = useState('');

  const close = () => ref.current?.close();

  const commands = useMemo<Command[]>(() => {
    const go = (slug: string | null, hash?: string) => () => {
      navigate(null, slug);
      if (hash) requestAnimationFrame(() => document.getElementById(hash)?.scrollIntoView({ block: 'start' }));
    };
    const { email, links } = content.profile;
    return [
      ...sections.map((s) => ({ id: `s-${s.id}`, label: s.title, group: 'Section', run: go(null, s.id) })),
      ...content.caseStudies.map((c) => ({ id: `c-${c.slug}`, label: c.title, group: 'Case study', run: go(c.slug) })),
      ...(links.resume.url ? [{ id: 'resume', label: 'Open the resume (PDF)', group: 'Action', run: () => window.open(links.resume.url, '_blank') }] : []),
      {
        id: 'email',
        label: `Copy email: ${email}`,
        group: 'Action',
        run: () => {
          navigator.clipboard?.writeText(email).then(
            () => setNote('Email copied.'),
            () => (window.location.href = `mailto:${email}`),
          );
        },
      },
      ...(links.github ? [{ id: 'gh', label: 'GitHub', group: 'Action', run: () => window.open(links.github!.url, '_blank') }] : []),
      ...(links.linkedin ? [{ id: 'li', label: 'LinkedIn', group: 'Action', run: () => window.open(links.linkedin!.url, '_blank') }] : []),
      ...EDITIONS.map((e) => ({
        id: `e-${e.id}`,
        label: `${e.name} edition (${e.note})`,
        group: 'Edition',
        run: () => (window.location.href = editionHref(e.id)),
      })),
    ];
  }, [content, sections, navigate]);

  const q = query.trim().toLowerCase();
  const shown = q ? commands.filter((c) => `${c.group} ${c.label}`.toLowerCase().includes(q)) : commands;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const open = ref.current?.open;
      if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !open && !typing(e.target))) {
        e.preventDefault();
        if (open) close();
        else {
          setQuery('');
          setAt(0);
          setNote('');
          ref.current?.showModal();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => setAt(0), [query]);

  const run = (c: Command | undefined) => {
    if (!c) return;
    c.run();
    if (c.id !== 'email') close();
  };

  return (
    <dialog ref={ref} className="p-palette" aria-label="Command palette" onClick={(e) => e.target === ref.current && close()}>
      <input
        className="p-palette-input"
        type="text"
        value={query}
        placeholder="Jump to a section, a case study or an action"
        aria-label="Search commands"
        aria-controls="p-palette-list"
        aria-activedescendant={shown[at] ? `pc-${shown[at].id}` : undefined}
        role="combobox"
        aria-expanded="true"
        autoFocus
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setAt((i) => Math.min(i + 1, shown.length - 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setAt((i) => Math.max(i - 1, 0));
          } else if (e.key === 'Enter') {
            e.preventDefault();
            run(shown[at]);
          }
        }}
      />
      <ul className="p-palette-list" id="p-palette-list" role="listbox">
        {shown.map((c, i) => (
          <li
            key={c.id}
            id={`pc-${c.id}`}
            role="option"
            aria-selected={i === at}
            onPointerMove={() => setAt(i)}
            onClick={() => run(c)}
          >
            <span>{c.label}</span>
            <span className="p-palette-group">{c.group}</span>
          </li>
        ))}
        {shown.length === 0 && <li className="p-palette-empty">Nothing matches “{query}”.</li>}
      </ul>
      <p className="p-palette-foot" aria-live="polite">
        {note || (
          <>
            <kbd>↑</kbd> <kbd>↓</kbd> to move, <kbd>Enter</kbd> to open, <kbd>Esc</kbd> to close
          </>
        )}
      </p>
    </dialog>
  );
}
