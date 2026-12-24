export default function Icon({ name, spin, brand, className = '', ...rest }) {
  const family = brand ? 'fa-brands' : 'fa-solid';
  return (
    <i
      className={`${family} fa-${name} fa-fw ${spin ? 'fa-spin' : ''} ${className}`.trim()}
      aria-hidden="true"
      {...rest}
    />
  );
}
