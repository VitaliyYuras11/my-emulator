import { createContext, useContext, useState, type ReactNode } from 'react';

interface Sel {
  campaigns: string[];
  adsets: string[];
  setCampaigns: (v: string[]) => void;
  setAdsets: (v: string[]) => void;
}

const Ctx = createContext<Sel>(null!);
export const useSelection = () => useContext(Ctx);

export function SelectionProvider({ children }: { children: ReactNode }) {
  const [campaigns, setCampaigns] = useState<string[]>([]);
  const [adsets, setAdsets] = useState<string[]>([]);
  return <Ctx.Provider value={{ campaigns, adsets, setCampaigns, setAdsets }}>{children}</Ctx.Provider>;
}
