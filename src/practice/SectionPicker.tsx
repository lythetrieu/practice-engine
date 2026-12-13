// The section switch above the map (Learn) and the skills list (Review). When every section fits, it is a row of tabs.
// When it does not (six sections on a phone), a sideways-scrolling row hides some of them, so it becomes one button:
// the current section's name, a dot per section (how many there are, which one this is), and a list of all of them.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { SUBJECTS, SUBJECT_NAME, WORLDS, type Subject } from './curriculum';
import type { Progress } from './store';

/** "2 worlds · 3 of 9 levels done": the line under a section in the list. */
export function sectionLine(p: Progress, s: Subject): string {
  const ws = WORLDS[s] ?? [], ls = ws.flatMap((w) => w.lessons);
  return `${ws.length} ${ws.length === 1 ? 'world' : 'worlds'} · ${ls.filter((l) => p.lessons[l.id]).length} of ${ls.length} levels done`;
}

export function SectionPicker({ value, onPick, tabsClass, detail, label = 'Section' }: {
  value: Subject; onPick: (s: Subject) => void; tabsClass: string; detail?: (s: Subject) => ReactNode; label?: string;
}) {
  const wrap = useRef<HTMLDivElement>(null), probe = useRef<HTMLDivElement>(null), menu = useRef<HTMLDivElement>(null);
  const [fits, setFits] = useState(true);
  const [open, setOpen] = useState(false);

  // Fits: the tabs' natural width (an invisible copy) against the room the wrapper has.
  useLayoutEffect(() => {
    const w = wrap.current, pr = probe.current;
    if (!w || !pr) return;
    const check = () => setFits(pr.scrollWidth <= w.clientWidth + 1);
    check();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    ro?.observe(w);
    return () => ro?.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); wrap.current?.querySelector<HTMLElement>('.sp-btn')?.focus(); } };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    menu.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  useEffect(() => { if (fits) setOpen(false); }, [fits]);

  const tabs = (live: boolean) => SUBJECTS.map((s) => (
    <button key={s} type="button" tabIndex={live ? undefined : -1} aria-pressed={live ? value === s : undefined} className={value === s ? 'on' : ''}
      onClick={live ? () => onPick(s) : undefined}>{SUBJECT_NAME[s]}</button>
  ));
  const at = SUBJECTS.indexOf(value);

  return (
    <div className="sp" ref={wrap}>
      <div className={tabsClass + ' sp-probe'} ref={probe} aria-hidden="true">{tabs(false)}</div>
      {fits ? (
        <div role="group" aria-label={label} className={tabsClass}>{tabs(true)}</div>
      ) : (
        <>
          <button type="button" className="sp-btn press" aria-haspopup="true" aria-expanded={open}
            aria-label={`${label}: ${SUBJECT_NAME[value]}, ${at + 1} of ${SUBJECTS.length}. Change section`} onClick={() => setOpen((o) => !o)}>
            <span className="sp-txt">
              <span className="sp-name">{SUBJECT_NAME[value]}</span>
              <span className="sp-dots" aria-hidden="true">{SUBJECTS.map((s, i) => <i key={s} className={i === at ? 'on' : ''} />)}<em>{at + 1}/{SUBJECTS.length}</em></span>
            </span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={open ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>
          </button>
          {open ? (
            <div className="sp-menu fx-pop" ref={menu} role="group" aria-label={`${SUBJECTS.length} sections`}>
              <p className="sp-menu-h">{SUBJECTS.length} sections</p>
              {SUBJECTS.map((s, i) => (
                <button key={s} type="button" className={'sp-item' + (s === value ? ' on' : '')} aria-current={s === value}
                  onClick={() => { setOpen(false); onPick(s); }}>
                  <span className="sp-n" aria-hidden="true">{i + 1}</span>
                  <span className="sp-item-t"><b>{SUBJECT_NAME[s]}</b>{detail ? <small>{detail(s)}</small> : null}</span>
                  {s === value ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg> : null}
                </button>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
