import { Link } from 'react-router-dom';
import { useAuthCta } from '../../hooks/useAuthCta';

export default function AuthLink({
  intent = 'default',
  authedLabel,
  children,
  className = '',
  ...rest
}) {
  const { loading, isAuthed, to } = useAuthCta(intent);

  if (loading) {
    return (
      <span
        aria-hidden="true"
        className={`${className} pointer-events-none opacity-0 select-none`}
      >
        {children}
      </span>
    );
  }

  return (
    <Link to={to} className={className} {...rest}>
      {isAuthed && authedLabel ? authedLabel : children}
    </Link>
  );
}
