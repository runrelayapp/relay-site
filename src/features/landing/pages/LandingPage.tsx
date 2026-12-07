import { useEffect } from 'react';

/**
 * The marketing homepage is static (`public/home.html`) so it can match the
 * provided design and SEO markup exactly. Client-side visits to `/` reload it.
 */
export function LandingPage(): React.JSX.Element {
  useEffect(() => {
    window.location.replace('/');
  }, []);

  return <></>;
}
