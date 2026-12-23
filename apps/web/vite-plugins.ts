import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { promisify } from "node:util";
import { brotliCompress, constants } from "node:zlib";

import type { Plugin } from "vite-plus";

const brotli = promisify(brotliCompress);

/** Text the server would otherwise compress for every visitor. */
const COMPRESSIBLE = /\.(?:css|js|json|mjs|svg|wasm)$/u;

/**
 * Leaves a `.br` next to every script and stylesheet, which the server sends as
 * it is (`apps/server/src/assets.rs`).
 *
 * At the highest level, since it happens once: the files are 15 % smaller than
 * what the server managed on the fly, and cost it nothing. `index.html` is left
 * out because the server writes the instance's name and colours into it.
 */
export function precompress(): Plugin {
  let outDir = "dist";
  return {
    apply: "build",
    closeBundle: async () => {
      const entries = await readdir(outDir, {
        recursive: true,
        withFileTypes: true,
      });
      await Promise.all(
        entries
          .filter((entry) => entry.isFile() && COMPRESSIBLE.test(entry.name))
          .map((entry) => compress(path.join(entry.parentPath, entry.name)))
      );
    },
    configResolved: (config) => {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    name: "tessera:precompress",
  };
}

async function compress(file: string) {
  const source = await readFile(file);
  const smaller = await brotli(source, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
      [constants.BROTLI_PARAM_SIZE_HINT]: source.length,
    },
  });
  if (smaller.length < source.length) {
    await writeFile(`${file}.br`, smaller);
  }
}

/** The one font every page is written in. The others load when a page needs them. */
const TEXT_FONT = /geist-latin-wght-normal-[^/]*\.woff2$/u;

/**
 * Asks for the text font along with the page. The browser finds it otherwise
 * only once the page is drawn, and then draws every word a second time.
 */
export function preloadTextFont(): Plugin {
  return {
    apply: "build",
    name: "tessera:preload-text-font",
    transformIndexHtml: {
      handler: (_html, { bundle }) => {
        const font = Object.keys(bundle ?? {}).find((name) =>
          TEXT_FONT.test(name)
        );
        if (!font) {
          throw new Error("the text font is not in the bundle");
        }
        return [
          {
            attrs: {
              as: "font",
              crossorigin: true,
              href: `/${font}`,
              rel: "preload",
              type: "font/woff2",
            },
            injectTo: "head",
            tag: "link",
          },
        ];
      },
      order: "post",
    },
  };
}
