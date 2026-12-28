import { useState, useRef } from 'react';
import './Folder.css';

/*
 * Folder — React Bits–style animated folder card for SkillSwap
 *
 * Props:
 *   color      string   Folder body color (hex / CSS var). Default: '#EDE3D0'
 *   label      string   Title shown on folder tab
 *   items      node[]   Array of React nodes shown stacked inside the folder
 *   className  string   Extra class names on the root element
 *   onClick    fn       Called when folder is clicked (open/close toggle)
 */
export default function Folder({
  color = '#EDE3D0',
  label = '',
  items = [],
  className = '',
  onClick,
}) {
  const [open, setOpen] = useState(false);
  const folderRef = useRef(null);

  // Respect prefers-reduced-motion
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function handleToggle() {
    setOpen((v) => !v);
    onClick?.();
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleToggle();
    }
  }

  /* Derive a slightly darker shade for the folder tab */
  const tabColor = color;

  return (
    <div
      ref={folderRef}
      className={`folder-root${open ? ' folder-root--open' : ''} ${className}`}
      style={{ '--folder-color': color, '--folder-tab-color': tabColor }}
      role="button"
      tabIndex={0}
      aria-expanded={open}
      aria-label={label || 'Skill folder'}
      onClick={handleToggle}
      onKeyDown={handleKeyDown}
      data-reduced={prefersReduced ? 'true' : undefined}
    >
      {/* Tab */}
      <div className="folder-tab">
        <span className="folder-tab__label">{label}</span>
      </div>

      {/* Body */}
      <div className="folder-body">
        {/* Stacked papers (back layers) */}
        <div className="folder-papers" aria-hidden="true">
          <div className="folder-paper folder-paper--3" />
          <div className="folder-paper folder-paper--2" />
          <div className="folder-paper folder-paper--1" />
        </div>

        {/* Content: visible when open */}
        <div className="folder-content" aria-hidden={!open}>
          {items.map((node, i) => (
            <div key={i} className="folder-content__item">
              {node}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
