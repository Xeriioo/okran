import type { components } from "@okran/api/schema";
import { useSession } from "@okran/auth/hooks";
import { Button } from "@okran/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@okran/ui/components/dropdown-menu";
import { formatNumber } from "@okran/ui/lib/format";
import { cn } from "@okran/ui/lib/utils";
import {
  IconDotsVertical,
  IconPencil,
  IconPlus,
  IconStar,
  IconTrash,
} from "@tabler/icons-react";
import { useState } from "react";

import { CHIP, ROW_BUTTON } from "@/components/admin/controls";
import { RowList } from "@/components/admin/item-row";
import { ListError, ListSkeleton } from "@/components/admin/list-state";
import { StorageRow, storageKind } from "@/components/admin/storage-row";
import { usagePercent } from "@/components/admin/usage-bar";
import { useSettings } from "@/hooks/admin/use-settings";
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

  const { data: settings } = useSettings();
  const locked = settings?.backends_locked === true;
  // Also false until the answer is in, so no action shows and then goes away.
  const canWrite =
    settings?.backends_locked === false &&
    hasPermission(account, PERMISSIONS.settingsWrite);
  const list = sortDefaultFirst(backends.data ?? []);
  const total = list.reduce((sum, backend) => sum + backend.used_bytes, 0);
  const description = [
    list.length > 1 ? m.settings_storage_backends_card_description() : null,
    locked ? m.settings_locked() : null,
  ]
    .filter(Boolean)
    .join(" ");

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
            className={cn(CHIP, "-mr-1.5")}
            onClick={() => openEditor(null)}
            type="button"
            variant="outline"
          >
            <IconPlus />
            {m.settings_storage_backends_add()}
          </Button>
        )
      }
      description={description || undefined}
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
        <RowList>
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
        </RowList>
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
  const location = [backend.url, backend.access_key]
    .filter(Boolean)
    .join(" · ");
  // The store's own wording, so it stays untranslated; whole on hover.
  const problem = [
    !backend.reachable && m.settings_storage_backends_unreachable_badge(),
    backend.last_error,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <StorageRow
      action={children}
      capacity={backend.capacity_bytes || null}
      detail={backendDetail(backend, total)}
      kind={storageKind(backend.url)}
      name={backend.name}
      problem={problem}
      problemTitle={backend.last_error ?? undefined}
      used={backend.used_bytes}
    >
      <div className="mt-1 flex items-baseline gap-x-6 gap-y-0.5 text-muted-foreground text-xs max-sm:flex-col">
        <span
          className="min-w-0 max-w-full flex-1 truncate font-mono"
          title={location}
        >
          {location}
        </span>
        <BackendCheckedAt backend={backend} />
      </div>
    </StorageRow>
  );
}

/**
 * What sets it apart. "Default" means something only beside another location, and a
 * share of the total only where there is no limit to compare with.
 */
function backendDetail(backend: Backend, total: number | null): string[] {
  const detail: string[] = [];
  if (!backend.capacity_bytes && total) {
    detail.push(
      m.dashboard_storage_location_of_total({
        percent: formatNumber(
          usagePercent(backend.used_bytes, total),
          getLocale()
        ),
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
            className={cn(ROW_BUTTON, "-mr-2")}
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
