import { useState } from 'react';
import styles from './Cell.module.css';

function XMark({ ghost }) {
  return (
    <svg className={styles.xSvg} viewBox="0 0 100 100">
      <line className={`${styles.xLine} ${ghost ? styles.ghost : ''}`} x1="15" y1="15" x2="85" y2="85" />
      <line className={`${styles.xLine} ${styles.xLine2} ${ghost ? styles.ghost : ''}`} x1="85" y1="15" x2="15" y2="85" />
    </svg>
  );
}

function OMark({ ghost }) {
  return (
    <svg className={styles.oSvg} viewBox="0 0 100 100">
      <circle className={`${styles.oCircle} ${ghost ? styles.ghost : ''}`} cx="50" cy="50" r="35" />
    </svg>
  );
}

export function Cell({ value, onClick, isWinning, disabled, hoverSymbol }) {
  const [hovered, setHovered] = useState(false);

  const classes = [
    styles.cell,
    value ? styles.occupied : '',
    isWinning ? styles.winning : '',
    disabled ? styles.disabled : '',
  ].filter(Boolean).join(' ');

  const showGhost = hovered && !value && !disabled && hoverSymbol;

  return (
    <div
      className={classes}
      onClick={!value && !disabled ? onClick : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {(value || showGhost) && (
        (value || hoverSymbol) === 'X'
          ? <XMark ghost={showGhost && !value} />
          : <OMark ghost={showGhost && !value} />
      )}
    </div>
  );
}
