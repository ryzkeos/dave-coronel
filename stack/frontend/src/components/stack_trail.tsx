import { useEffect, useLayoutEffect, useRef } from 'react';
import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { use_stack, use_stack_parent, type StackLevel } from '../context/stack_context';
import { ArrowLeftIcon, ArrowRightIcon, ChevronRightIcon } from './icons';

export type { StackLevel };

export function StackTrail({ levels }: { levels: StackLevel[] }) {
  const { set_levels } = use_stack();
  const levels_key = levels.map((level) => `${level.label}|${level.to ?? ''}`).join('>');

  useLayoutEffect(() => {
    set_levels(levels);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [levels_key, set_levels]);

  return null;
}

export function StackBar() {
  const { levels, is_active } = use_stack();
  const parent = use_stack_parent();
  const { pathname } = useLocation();
  const back_ref = useRef<{ from: string; to: string } | null>(null);
  const [forward_to, set_forward_to] = useState<string | null>(null);
  const scroller_ref = useRef<HTMLDivElement>(null);
  const levels_key = levels.map((level) => level.label).join('|');

  useEffect(() => {
    const scroller = scroller_ref.current;
    if (!scroller) return;
    const show_current = () => {
      scroller.scrollLeft = scroller.scrollWidth;
    };
    show_current();
    const observer = new ResizeObserver(show_current);
    observer.observe(scroller);
    return () => observer.disconnect();
  }, [levels_key, is_active]);

  useEffect(() => {
    const back = back_ref.current;
    back_ref.current = null;
    set_forward_to(back && back.to === pathname ? back.from : null);
  }, [pathname]);

  if (!is_active || levels.length === 0) return null;

  return (
    <nav className="stack_bar" aria-label="Browsing path">
      <div className="stack_row">
      <div ref={scroller_ref} className="stack_scroller">
        <ol className="stack_list">
          {levels.map((level, index) => {
            const is_last = index === levels.length - 1;
            return (
              <li key={`${level.label}-${index}`} className="stack_item">
                {level.to && !is_last ? (
                  <Link to={level.to} className="stack_chip" title={level.label}>
                    {level.label}
                  </Link>
                ) : (
                  <span className="stack_chip stack_chip_current" title={level.label} aria-current="page">
                    {level.label}
                  </span>
                )}
                {!is_last && <ChevronRightIcon className="icon stack_separator" />}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="stack_nav">
        {parent?.to ? (
          <Link
            to={parent.to}
            className="stack_nav_button"
            title={`Back to ${parent.label}`}
            onClick={() => {
              back_ref.current = { from: pathname, to: parent.to ?? '' };
            }}
          >
            <ArrowLeftIcon className="icon" />
            Back
          </Link>
        ) : (
          <span className="stack_nav_button" aria-disabled="true">
            <ArrowLeftIcon className="icon" />
            Back
          </span>
        )}
        <span className="stack_nav_divider" aria-hidden="true" />
        {forward_to ? (
          <Link to={forward_to} className="stack_nav_button" title="Go forward">
            Forward
            <ArrowRightIcon className="icon" />
          </Link>
        ) : (
          <span className="stack_nav_button" aria-disabled="true">
            Forward
            <ArrowRightIcon className="icon" />
          </span>
        )}
      </div>
      </div>
    </nav>
  );
}
