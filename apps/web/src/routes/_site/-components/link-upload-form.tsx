import { Input } from "@tessera/ui/components/input";
import { useState } from "react";

import * as m from "@/paraglide/messages";

interface LinkUploadFormProps {
  /** The submit button sits on the lower layer of the panel and points here by id. */
  id: string;
  onSubmit: (payload: { url: string }) => void;
  /** Prefill, from a share sheet. */
  initialUrl?: string;
}

export function LinkUploadForm({
  id,
  onSubmit,
  initialUrl = "",
}: LinkUploadFormProps) {
  const [url, setUrl] = useState(initialUrl);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (url.trim().length > 0) {
      onSubmit({ url: url.trim() });
    }
  };

  return (
    <form id={id} onSubmit={handleSubmit}>
      <Input
        aria-label={m.upload_tab_link()}
        autoComplete="off"
        className="h-12 px-3.5 text-base"
        onChange={(event) => setUrl(event.target.value)}
        placeholder={m.upload_link_placeholder()}
        required
        type="url"
        value={url}
      />
    </form>
  );
}
