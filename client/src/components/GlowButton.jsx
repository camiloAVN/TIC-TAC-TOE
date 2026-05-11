import styles from './GlowButton.module.css';

export function GlowButton({ children, variant = 'cyan', size = 'normal', className = '', ...props }) {
  const classes = [
    styles.button,
    variant === 'magenta' ? styles.magenta : '',
    size === 'small' ? styles.small : '',
    size === 'large' ? styles.large : '',
    className,
  ].filter(Boolean).join(' ');

  return (
    <button className={classes} {...props}>
      {children}
    </button>
  );
}
