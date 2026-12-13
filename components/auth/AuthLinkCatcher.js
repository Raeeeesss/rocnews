'use client';

import { useEffect } from 'react';

/**
 * A Supabase email link can land on any page (a link sent from the Supabase
 * dashboard opens the home page) with the session or an error after "#".
 * Hand it to /auth/finish, which signs the reader in or explains the error.
 */
export default function AuthLinkCatcher() {
  useEffect(() => {
    const { hash, pathname } = window.location;
    if (pathname === '/auth/finish' || !hash) return;
    if (/(^#|&)(access_token|error_code)=/.test(hash)) window.location.replace(`/auth/finish${hash}`);
  }, []);
  return null;
}
