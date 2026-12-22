import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

import { copyText } from "@/lib/copy-text";
import * as m from "@/paraglide/messages";
import { StubButton } from "@/routes/_site/-components/stub-button";

const COPIED_MS = 2000;

export function CopyButton({
  text,
}: {
  /** Null while the text loads: the button keeps its place, so nothing moves when it arrives. */
  text: string | null;
}) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    if (text !== null && (await copyText(text))) {
      setCopied(true);
    }
  };

  return (
    <StubButton
      disabled={text === null}
      icon={copied ? <Check /> : <Copy />}
      label={copied ? m.share_copied() : m.share_copy()}
      onClick={handleCopy}
    />
  );
}
