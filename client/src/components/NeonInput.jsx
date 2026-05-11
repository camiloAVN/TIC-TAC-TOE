import styles from './NeonInput.module.css';

export function NeonInput({ label, error, className = '', ...props }) {
  return (
    <div className={`${styles.wrapper} ${className}`}>
      {label && <label className={styles.label}>{label}</label>}
      <input className={`${styles.input} ${error ? styles.error : ''}`} {...props} />
      <span className={styles.errorMsg}>{error || ''}</span>
    </div>
  );
}
