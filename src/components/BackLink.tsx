import type { ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  const location = useLocation();
  const navigate = useNavigate();

  if (location.key !== 'default') {
    return (
      <button type="button" className="back-link" onClick={() => navigate(-1)}>
        ← Back
      </button>
    );
  }

  return (
    <Link className="back-link" to={to}>
      ← {children}
    </Link>
  );
}
