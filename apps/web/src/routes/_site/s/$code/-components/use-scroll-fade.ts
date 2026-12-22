import { useState } from "react";

/**
 * Fades the foot of a scrolling area while there is more below, so content
 * never runs hard into the perforation. Spread `props` on the element that
 * scrolls and add `fade` to its classes.
 */
export function useScrollFade() {
  const [atEnd, setAtEnd] = useState(true);

  const measure = (area: HTMLElement) =>
    setAtEnd(area.scrollTop + area.clientHeight >= area.scrollHeight - 4);

  return {
    fade: atEnd ? undefined : "mask-b-from-[calc(100%-3rem)]",
    props: {
      onScroll: (event: React.UIEvent<HTMLElement>) =>
        measure(event.currentTarget),
      ref: (area: HTMLElement | null) => {
        if (area) {
          measure(area);
        }
      },
    },
  };
}
