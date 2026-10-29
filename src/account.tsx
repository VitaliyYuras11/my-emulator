import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Account } from '../shared/types';
import { send, setSymbol } from './api';

const fallback: Account = { name: 'GoldTraffic 03 - 136', accountId: '1150328374', currency: 'USD', symbol: '$', business: 'My Business' };
const Ctx = createContext<{ account: Account; save: (a: Account) => Promise<void> }>({ account: fallback, save: async () => {} });
export const useAccount = () => useContext(Ctx);

export function AccountProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);

  useEffect(() => {
    fetch('/api/account')
      .then((r) => r.json())
      .then((a: Account) => { setSymbol(a.symbol); setAccount(a); })
      .catch(() => setAccount(fallback));
  }, []);

  const save = async (a: Account) => {
    const next = await send<Account>('PUT', '/api/account', a);
    setSymbol(next.symbol);
    setAccount(next);
  };

  if (!account) return null;
  return <Ctx.Provider value={{ account, save }}>{children}</Ctx.Provider>;
}
