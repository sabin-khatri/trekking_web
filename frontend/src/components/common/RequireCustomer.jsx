import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getCustomerSession } from '../../services/customerAuth';

export default function RequireCustomer({ children }) {
  const [authorized, setAuthorized] = useState(null);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    getCustomerSession().then((session) => {
      if (active) setAuthorized(Boolean(session));
    });
    return () => { active = false; };
  }, []);

  if (authorized === null) return <div className="flex min-h-[70vh] items-center justify-center text-slate-600" role="status">Checking account…</div>;
  if (!authorized) return <Navigate to="/customer-login" replace state={{ from: location }} />;
  return children;
}
