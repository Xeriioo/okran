import {
  IconDotsVertical,
  IconPencil,
  IconPlus,
  IconStar,
  IconTrash,
} from "@tabler/icons-react";
import type { components } from "@tessera/api/schema";
import { useSession } from "@tessera/auth/hooks";
import { Button } from "@tessera/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@tessera/ui/components/dropdown-menu";
import { formatBytes, formatNumber } from "@tessera/ui/lib/format";
import { cn } from "@tessera/ui/lib/utils";
import { useState } from "react";

import { RuledList } from "@/components/admin/admin-table";
import { ListError, ListSkeleton } from "@/components/admin/list-state";
import { ALERT_TEXT } from "@/components/admin/tone";
import {
  UsageBar,
  UsedBytes,
  usagePercent,
} from "@/components/admin/usage-bar";
import {
  useSetDefaultStorageBackend,
  useStorageBackends,
} from "@/hooks/admin/use-storage-backends";
import { useDateTimeFormatter } from "@/hooks/use-date-time-formatter";
import { hasPermission, PERMISSIONS } from "@/lib/admin/permissions";
import { getLocale } from "@/lib/locale";
import * as m from "@/paraglide/messages";

import { DeleteStorageBackendDialog } from "./delete-storage-backend-dialog";
import { SettingsCard } from "./settings-page";
import { StorageBackendEditorDialog } from "./storage-backend-editor-dialog";

type Backend = components["schemas"]["BackendResponse"];

/**
 * Where files are stored is not a set of `settings::keys()` but rows in the
 * `storage_backends` table, behind the `/admin/storage/backends` endpoints
 * instead of `PUT /admin/settings`. So this section owns its queries and mutations
 * and does not share `useSettingsForm`.
 *
 * One row per backend, drawn like the dashboard's storage list. The server sends the
 * location without credentials and the access key ID masked, enough to tell two
 * buckets apart.
 */
export function StorageBackendsCard() {
  const backends = useStorageBackends();
  const { data: account } = useSession();
  const setDefault = useSetDefaultStorageBackend();

  const [editing, setEditing] = useState<Backend | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [deleting, setDeleting] = useState<Backend | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const canWrite = hasPermission(account, PERMISSIONS.settingsWrite);
  const list = sortDefaultFirst(backends.data ?? []);
  const total = list.reduce((sum, backend) => sum + backend.used_bytes, 0);

  const openEditor = (backend: Backend | null) => {
    setEditing(backend);
    setEditorOpen(true);
  };

  const openDelete = (backend: Backend) => {
    setDeleting(backend);
    setDeleteOpen(true);
  };

  return (
    <SettingsCard
      action={
        canWrite && (
          <Button
            onClick={() => openEditor(null)}
            size="sm"
            type="button"
            variant="outline"
          >
            <IconPlus />
            {m.settings_storage_backends_add()}
          </Button>
        )
      }
      description={
        list.length > 1
          ? m.settings_storage_backends_card_description()
          : undefined
      }
      title={m.settings_storage_backends_card_title()}
    >
      {backends.isPending && <ListSkeleton rows={2} />}
      {backends.isError && (
        <ListError
          isRetrying={backends.isFetching}
          message={m.settings_storage_backends_load_error()}
          onRetry={() => backends.refetch()}
        />
      )}
      {backends.data && (
        <RuledList>
          {list.map((backend) => (
            <BackendRow
              backend={backend}
              key={backend.name}
              total={list.length > 1 ? total : null}
            >
              {canWrite && (
                <BackendActions
                  backend={backend}
                  isSettingDefault={setDefault.isPending}
                  onDelete={() => openDelete(backend)}
                  onEdit={() => openEditor(backend)}
                  onSetDefault={() => setDefault.mutate(backend.name)}
                />
              )}
            </BackendRow>
          ))}
        </RuledList>
      )}

      {canWrite && (
        <StorageBackendEditorDialog
          backend={editing}
          onOpenChange={setEditorOpen}
          open={editorOpen}
        />
      )}
      {canWrite && (
        <DeleteStorageBackendDialog
          backend={deleting}
          onOpenChange={setDeleteOpen}
          open={deleteOpen}
        />
      )}
    </SettingsCard>
  );
}

/** The default backend leads, since it is where new uploads go; the rest by name. */
function sortDefaultFirst(list: Backend[]): Backend[] {
  return list.toSorted(
    (a, b) =>
      Number(b.is_default) - Number(a.is_default) ||
      a.name.localeCompare(b.name)
  );
}

function BackendRow({
  backend,
  total,
  children,
}: {
  backend: Backend;
  /** Used on every backend together; `null` when this is the only one. */
  total: number | null;
  /** The actions menu, for accounts that may write. */
  children: React.ReactNode;
}) {
  const capacity = backend.capacity_bytes || null;
  const detail = backendDetail(backend, total);
  const location = [backend.url, backend.access_key]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-start gap-3 py-3 text-sm">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-4">
          <span className="truncate font-medium">{backend.name}</span>
          <span className="shrink-0 text-muted-foreground tabular-nums">
            <UsedBytes total={capacity} used={backend.used_bytes} />
            {" / "}
            {capacity === null
              ? m.settings_storage_backends_capacity_unlimited()
              : formatBytes(capacity)}
          </span>
        </div>
        {capacity !== null && (
          <UsageBar total={capacity} used={backend.used_bytes} />
        )}
        {(detail.length > 0 || !backend.reachable) && (
          <p className="text-muted-foreground text-xs">
            {!backend.reachable && (
              <span className={cn("font-medium", ALERT_TEXT)}>
                {m.settings_storage_backends_unreachable_badge()}
                {detail.length > 0 && " · "}
              </span>
            )}
            {detail.join(" · ")}
          </p>
        )}
        <div className="flex gap-x-6 gap-y-1.5 text-muted-foreground text-xs max-sm:flex-col">
          <span className="min-w-0 flex-1 truncate font-mono" title={location}>
            {location}
          </span>
          <BackendCheckedAt backend={backend} />
        </div>
        {/* The store's own wording, so it stays untranslated; whole on hover. */}
        {backend.last_error && (
          <span
            className={cn("truncate text-xs", ALERT_TEXT)}
            title={backend.last_error}
          >
            {backend.last_error}
          </span>
        )}
      </div>
      {children}
    </li>
  );
}

/**
 * How full it is and what sets it apart. "Default" means something only beside another
 * location, and a share of the total only where there is no limit to compare with.
 */
function backendDetail(backend: Backend, total: number | null): string[] {
  const locale = getLocale();
  const detail: string[] = [];
  if (backend.capacity_bytes) {
    detail.push(
      m.dashboard_storage_location_of_capacity({
        percent: formatNumber(
          usagePercent(backend.used_bytes, backend.capacity_bytes),
          locale
        ),
      })
    );
  } else if (total) {
    detail.push(
      m.dashboard_storage_location_of_total({
        percent: formatNumber(usagePercent(backend.used_bytes, total), locale),
      })
    );
  }
  if (backend.is_default && total !== null) {
    detail.push(m.settings_storage_backends_default_badge());
  }
  if (backend.read_only) {
    detail.push(m.settings_storage_backends_read_only_badge());
  }
  if (backend.direct_access) {
    detail.push(m.settings_storage_backends_direct_access_badge());
  }
  return detail;
}

/** When the store was last called. Nothing before the first call after start-up. */
function BackendCheckedAt({ backend }: { backend: Backend }) {
  const formatDateTime = useDateTimeFormatter();
  if (!backend.last_checked_at) {
    return null;
  }
  return (
    <span className="shrink-0 tabular-nums">
      {m.settings_storage_backends_last_checked({
        time: formatDateTime(backend.last_checked_at),
      })}
    </span>
  );
}

function BackendActions({
  backend,
  isSettingDefault,
  onSetDefault,
  onEdit,
  onDelete,
}: {
  backend: Backend;
  isSettingDefault: boolean;
  onSetDefault: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            aria-label={m.settings_storage_backends_actions_aria({
              name: backend.name,
            })}
            className="-mt-1.5 -mr-1.5 shrink-0 text-muted-foreground max-md:-mt-2.5 max-md:size-10"
            size="icon"
            type="button"
            variant="ghost"
          />
        }
      >
        <IconDotsVertical />
      </DropdownMenuTrigger>
      {/* One width for every row's menu, whatever it holds: by default the
          popup takes the trigger's width, too narrow for "Make default". */}
      <DropdownMenuContent align="end" className="w-44">
        {!backend.is_default && (
          <DropdownMenuItem disabled={isSettingDefault} onClick={onSetDefault}>
            <IconStar />
            {m.settings_storage_backends_set_default()}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={onEdit}>
          <IconPencil />
          {m.settings_storage_backends_edit()}
        </DropdownMenuItem>
        {/* The default cannot be removed (the server refuses), so it gets no
            item at all rather than a disabled one that needs explaining. */}
        {!backend.is_default && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onDelete} variant="destructive">
              <IconTrash />
              {m.settings_storage_backends_delete()}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
