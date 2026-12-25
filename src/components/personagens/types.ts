export type HubObra = { id: number; title: string; type: string; role: string; color: string | null };

export type HubCharacter = {
  id: number;
  anilistId: number;
  name: string;
  nameNative: string | null;
  image: string | null;
  customImage: string | null;
  gender: string | null;
  age: string | null;
  tier: string | null;
  note: string | null;
  favorite: boolean;
  position: number;
  placed: boolean;
  obras: HubObra[];
};

export const TIER_STYLE: Record<string, string> = {
  S: "bg-sun text-coal",
  A: "bg-brick text-white",
  B: "bg-royal text-white",
  C: "bg-[#8ad0fa] text-coal",
  D: "bg-[#b3b1d3] text-coal",
  E: "bg-[#6b67a8] text-white",
  F: "bg-[#474464] text-white",
  LIXO: "bg-[#5f5c7e] text-white",
};
