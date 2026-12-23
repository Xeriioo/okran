import { useEffect, useState } from "react";

import { highlight } from "@/lib/highlight";
import type { Token } from "@/lib/shiki";

/** A text's coloured lines, by chunks. A chunk is missing until it is ready. */
export type ColouredChunks = readonly (Token[][] | undefined)[];

const NONE: ColouredChunks = [];

export function useHighlight(code: string, language: string): ColouredChunks {
  const [held, setHeld] = useState({ chunks: NONE, code, language });

  useEffect(
    () =>
      highlight(code, language, (chunk, lines) =>
        setHeld((last) => {
          const same = last.code === code && last.language === language;
          const chunks = same ? [...last.chunks] : [];
          chunks[chunk] = lines;
          return { chunks, code, language };
        })
      ),
    [code, language]
  );

  return held.code === code && held.language === language ? held.chunks : NONE;
}
