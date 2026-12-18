'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { CheckIcon, ChevronDown } from '@/lib/icons';

type Option = { value: string; label: string };

/** Dark, keyboard-accessible replacement for the native sort <select> (listbox pattern). */
export default function SortMenu({ value, options, onChange }: { value: string; options: Option[]; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const uid = useId();
  const selected = Math.max(0, options.findIndex((o) => o.value === value));
  const current = options[selected];

  useEffect(() => {
    if (!open) return;
    list.current?.focus({ preventScroll: true });
    const onDoc = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const close = (refocus = true) => { setOpen(false); if (refocus) btn.current?.focus({ preventScroll: true }); };
  const choose = (i: number) => { close(); if (options[i].value !== value) onChange(options[i].value); };
  const openMenu = () => { setActive(selected); setOpen(true); };

  const onButtonKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openMenu(); }
  };
  const onListKey = (e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); setActive((a) => (a + 1) % options.length); break;
      case 'ArrowUp': e.preventDefault(); setActive((a) => (a - 1 + options.length) % options.length); break;
      case 'Home': e.preventDefault(); setActive(0); break;
      case 'End': e.preventDefault(); setActive(options.length - 1); break;
      case 'Enter': case ' ': e.preventDefault(); choose(active); break;
      case 'Escape': e.preventDefault(); close(); break;
      case 'Tab': close(false); break;
    }
  };

  return (
    <div className="sortmenu" ref={wrap}>
      <button
        ref={btn}
        type="button"
        className="sortmenu__btn"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${uid}-list`}
        aria-label={`Sort by: ${current.label}`}
        onClick={() => (open ? close(false) : openMenu())}
        onKeyDown={onButtonKey}
      >
        <span className="sortmenu__label">Sort by</span>
        <span className="sortmenu__value">{current.label}</span>
        <ChevronDown className="sortmenu__chev" />
      </button>
      {open && (
        <ul ref={list} id={`${uid}-list`} role="listbox" tabIndex={-1} aria-label="Sort by" aria-activedescendant={`${uid}-o${active}`} className="sortmenu__list" onKeyDown={onListKey}>
          {options.map((o, i) => (
            <li
              key={o.value}
              id={`${uid}-o${i}`}
              role="option"
              aria-selected={o.value === value}
              className={`sortmenu__opt${i === active ? ' is-active' : ''}${o.value === value ? ' is-on' : ''}`}
              onMouseEnter={() => setActive(i)}
              onClick={() => choose(i)}
            >
              <span>{o.label}</span>
              {o.value === value && <CheckIcon size={16} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
