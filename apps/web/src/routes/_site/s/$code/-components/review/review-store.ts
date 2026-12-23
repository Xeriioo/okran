import { create } from "zustand";

import type { ReviewAccess } from "@/lib/api/review";

/** A place on a picture or a page, in shares of its size. */
export interface Spot {
  file: string;
  page?: number;
  x: number;
  y: number;
}

interface ReviewState {
  /** `null` on a share nobody may comment on. */
  access: ReviewAccess | null;
  /** The conversation looked at, on the picture and in the list. */
  active: string | null;
  /** Whether the viewer shows what is said beside the file. */
  open: boolean;
  /** Where the comment being written points. */
  spot: Spot | null;
  setAccess: (access: ReviewAccess | null) => void;
  setActive: (active: string | null) => void;
  setOpen: (open: boolean) => void;
  setSpot: (spot: Spot | null) => void;
}

/** Shared by the page, the viewer and the pins inside a document. */
export const useReviewStore = create<ReviewState>()((set) => ({
  access: null,
  active: null,
  open: false,
  setAccess: (access) =>
    set(
      access ? { access } : { access, active: null, open: false, spot: null }
    ),
  setActive: (active) => set({ active }),
  setOpen: (open) => set(open ? { open } : { active: null, open, spot: null }),
  setSpot: (spot) => set(spot ? { active: null, spot } : { spot }),
  spot: null,
}));
