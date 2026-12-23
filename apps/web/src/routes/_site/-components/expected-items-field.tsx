import { IconPlus, IconX } from "@tabler/icons-react";
import { Button } from "@tessera/ui/components/button";
import { useState } from "react";

import * as m from "@/paraglide/messages";

/** As many as the server takes. */
const MAX_ITEMS = 30;
const MAX_NAME = 80;

/**
 * What a request expects, one line each. Left empty, it asks for files in
 * general.
 */
export function ExpectedItemsField({
  items,
  onChange,
}: {
  items: string[];
  onChange: (items: string[]) => void;
}) {
  const [text, setText] = useState("");

  const add = () => {
    const name = text.trim();
    if (name !== "" && !items.includes(name) && items.length < MAX_ITEMS) {
      onChange([...items, name]);
    }
    setText("");
  };

  return (
    <div className="flex flex-col border-t border-raised-border px-2.5 py-1.5">
      {items.length > 0 && (
        <ul className="flex flex-col">
          {items.map((item) => (
            <li className="flex min-h-9 items-center gap-2 text-sm" key={item}>
              <span
                aria-hidden="true"
                className="ml-2.5 size-3.5 shrink-0 rounded-full border border-muted-foreground/60"
              />
              <span className="min-w-0 flex-1 truncate" title={item}>
                {item}
              </span>
              <Button
                aria-label={m.request_item_remove_aria({ name: item })}
                className="text-muted-foreground pointer-coarse:size-10"
                onClick={() =>
                  onChange(items.filter((other) => other !== item))
                }
                size="icon-sm"
                type="button"
                variant="ghost"
              >
                <IconX />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {items.length < MAX_ITEMS && (
        <label className="flex min-h-9 items-center gap-2 rounded-[0.625rem] transition-colors hover:bg-tile/60 focus-within:bg-tile">
          <IconPlus
            aria-hidden="true"
            className="ml-2 size-4 shrink-0 text-muted-foreground"
            stroke={1.8}
          />
          {/* 16px on a phone: iOS zooms the page into anything smaller */}
          <input
            aria-label={m.request_item_label()}
            className="h-9 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted-foreground sm:text-sm"
            maxLength={MAX_NAME}
            // A name typed and left there was meant to be on the list
            onBlur={add}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                event.preventDefault();
                add();
              }
            }}
            placeholder={
              items.length === 0
                ? m.request_item_placeholder()
                : m.request_item_another()
            }
            value={text}
          />
        </label>
      )}
    </div>
  );
}
