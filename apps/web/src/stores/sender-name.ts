import { create } from "zustand";

import { rememberedName } from "@/routes/_site/-components/sender-name";

interface SenderNameState {
  name: string;
  setName: (name: string) => void;
}

/** What a visitor calls themselves, for the files they add and for what they say. */
export const useSenderNameStore = create<SenderNameState>()((set) => ({
  name: rememberedName(),
  setName: (name) => set({ name }),
}));
