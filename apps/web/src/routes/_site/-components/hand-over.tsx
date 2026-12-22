import { IconExternalLink } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { toast } from "@tessera/ui/components/toast";
import { Check, Copy, Share2 } from "lucide-react";
import { useState } from "react";

import { PanelButton } from "@/components/panel-button";
import { apiErrorMessage } from "@/lib/api-error";
import { copyText } from "@/lib/copy-text";
import * as m from "@/paraglide/messages";
import { useShareStore } from "@/stores/share";

/** The ways to pass on a link that was just made. */
export function HandOver({ title, url }: { title: string; url: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = useShareStore((state) => state.canShare);
  const share = useShareStore((state) => state.share);

  const handleCopy = async () => {
    if (!(await copyText(url))) {
      return;
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleShare = async () => {
    const outcome = await share({ title, url });
    if (outcome.status === "failed") {
      toast.add({
        description: apiErrorMessage(outcome.error, m.common_try_again()),
        title: m.upload_result_share_failed(),
        type: "error",
      });
    }
  };

  return (
    <>
      <PanelButton
        icon={copied ? <Check /> : <Copy />}
        label={copied ? m.share_copied() : m.share_copy()}
        onClick={handleCopy}
      />
      <div className="flex gap-2">
        {canShare && (
          <Button
            className="h-10 flex-1 rounded-xl"
            onClick={handleShare}
            type="button"
            variant="outline"
          >
            <Share2 />
            {m.upload_result_share()}
          </Button>
        )}
        <Button
          className="h-10 flex-1 rounded-xl"
          nativeButton={false}
          render={
            <a href={url} rel="noopener noreferrer" target="_blank">
              <IconExternalLink />
              {m.upload_result_open()}
            </a>
          }
          variant="outline"
        />
      </div>
    </>
  );
}
