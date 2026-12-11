import { useEffect, useState } from 'react';

interface ServerInfo { lanAddresses: string[]; publicUrl: string | null }

/**
 * The URL phones should open. If the host opened the game on "localhost", phones can't use that,
 * so we swap in the computer's Wi-Fi address (or PUBLIC_URL when a tunnel/deployment is configured).
 */
export function useJoinBase(): string {
  const [base, setBase] = useState(() => window.location.origin);
  useEffect(() => {
    fetch('/api/info')
      .then((r) => r.json())
      .then((info: ServerInfo) => {
        if (info.publicUrl) return setBase(info.publicUrl);
        const { hostname, port, protocol } = window.location;
        const isLocal = hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
        if (isLocal && info.lanAddresses[0]) setBase(`${protocol}//${info.lanAddresses[0]}${port ? `:${port}` : ''}`);
      })
      .catch(() => {});
  }, []);
  return base;
}

export const prettyUrl = (url: string) => url.replace(/^https?:\/\//, '');
