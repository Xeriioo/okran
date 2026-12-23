import * as m from "@/paraglide/messages";

const IMAGES = ["jpg", "jpeg", "png", "webp", "heic", "heif", "gif", "avif"];
const DOCUMENTS = [
  "pdf",
  "doc",
  "docx",
  "odt",
  "rtf",
  "txt",
  "xls",
  "xlsx",
  "ods",
  "csv",
  "ppt",
  "pptx",
  "odp",
];

/** What a request can be narrowed to, as extensions. Empty takes anything. */
export const FILE_TYPE_SETS = {
  any: [],
  pdf: ["pdf"],
  scans: ["pdf", ...IMAGES],
  images: IMAGES,
  documents: DOCUMENTS,
} as const satisfies Record<string, readonly string[]>;

export type FileTypeSet = keyof typeof FILE_TYPE_SETS;

/** Whether a file's name ends in one of these, as the server decides it. */
export function takesFile(accepts: readonly string[], name: string): boolean {
  const lower = name.toLowerCase();
  return (
    accepts.length === 0 ||
    accepts.some((extension) => lower.endsWith(`.${extension}`))
  );
}

/** For a file input, so the picker greys out what would be refused. */
export function acceptAttribute(accepts: readonly string[]): string {
  return accepts.length === 0
    ? "*/*"
    : accepts.map((extension) => `.${extension}`).join(",");
}

export const TYPE_SET_NAMES: Record<FileTypeSet, () => string> = {
  any: m.request_types_any,
  documents: m.request_types_documents,
  images: m.request_types_images,
  pdf: m.request_types_pdf,
  scans: m.request_types_scans,
};

/** "PDF and images" for one of the sets, "PDF, JPG" for a list made elsewhere. */
export function typeNames(accepts: readonly string[]): string {
  const known = Object.entries(FILE_TYPE_SETS).find(
    ([, extensions]) => extensions.join(",") === accepts.join(",")
  );
  if (known) {
    return TYPE_SET_NAMES[known[0] as FileTypeSet]();
  }
  return accepts.map((extension) => extension.toUpperCase()).join(", ");
}
