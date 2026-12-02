import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    CloudDownload,
    Download,
    History,
    LoaderCircle,
    TriangleAlert,
    UserCheck,
    Users,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
} from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useDebounce } from '@/hooks/use-debounce';
import { __, intlLocale } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { index as accountsIndex } from '@/routes/accounts';
import {
    exportMethod as sisterAccountsExport,
    index as sisterAccountsIndex,
    sync as sisterAccountsSync,
} from '@/routes/sister-accounts';
import type { SisterAccount } from '@/types/account';

const ALL_TYPES = 'all';

type PaginationLink = {
    url: string | null;
    label: string;
    active: boolean;
};

type PageProps = {
    accounts: {
        data: SisterAccount[];
        links: PaginationLink[];
        from: number | null;
        to: number | null;
        total: number;
    };
    summary: {
        total: number;
        active: number;
        last_synced_at: string | null;
    };
    types: string[];
    isConfigured: boolean;
    filters: { search?: string | null; jenis_sdm?: string | null };
};

const dateTimeFormatter = new Intl.DateTimeFormat(intlLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
});

function paginationLabel(label: string): string {
    return label.replace('&laquo;', '«').replace('&raquo;', '»');
}

function Identifier({ value }: { value: string | null }) {
    return value ? (
        <span className="font-mono text-xs text-foreground tabular-nums">
            {value}
        </span>
    ) : (
        <span className="text-muted-foreground/60">—</span>
    );
}

export default function SisterAccountsIndex({
    accounts,
    summary,
    types,
    isConfigured,
    filters,
}: PageProps) {
    const [search, setSearch] = useState(filters.search || '');
    const [jenisSdm, setJenisSdm] = useState(filters.jenis_sdm || '');
    const debouncedSearch = useDebounce(search, 500);
    const isFirstRender = useRef(true);
    const [syncing, setSyncing] = useState(false);

    useEffect(() => {
        if (isFirstRender.current) {
            isFirstRender.current = false;

            return;
        }

        router.get(
            sisterAccountsIndex.url(),
            {
                search: debouncedSearch || undefined,
                jenis_sdm: jenisSdm || undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    }, [debouncedSearch, jenisSdm]);

    function sync(): void {
        router.post(
            sisterAccountsSync.url(),
            {},
            {
                preserveScroll: true,
                onStart: () => setSyncing(true),
                onFinish: () => setSyncing(false),
            },
        );
    }

    return (
        <>
            <Head title={__('SISTER Accounts')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    title={__('SISTER Accounts')}
                    description={__(
                        'Employees (SDM) downloaded from SISTER. Download again to add new employees and update the existing ones.',
                    )}
                    actions={
                        <>
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <a
                                    href={
                                        sisterAccountsExport({
                                            query: {
                                                search:
                                                    search.trim() || undefined,
                                                jenis_sdm:
                                                    jenisSdm || undefined,
                                            },
                                        }).url
                                    }
                                >
                                    <Download className="size-4" />
                                    {__('Download Excel')}
                                </a>
                            </Button>
                            <Button
                                onClick={sync}
                                disabled={!isConfigured || syncing}
                                className="cursor-pointer gap-2"
                            >
                                {syncing ? (
                                    <LoaderCircle className="size-4 animate-spin" />
                                ) : (
                                    <CloudDownload className="size-4" />
                                )}
                                {syncing
                                    ? __('Downloading...')
                                    : __('Download from SISTER')}
                            </Button>
                        </>
                    }
                >
                    <Link
                        href={accountsIndex()}
                        className="mb-3 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeft className="size-4" />
                        {__('Back to Accounts')}
                    </Link>
                </PageHeader>

                {!isConfigured && (
                    <div className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
                        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
                        <div>
                            <p className="font-medium text-foreground">
                                {__('SISTER credentials are not set')}
                            </p>
                            <p className="mt-0.5 text-muted-foreground">
                                {__(
                                    'Add SISTER_USERNAME, SISTER_PASSWORD and SISTER_ID_PENGGUNA to the .env file on the server to enable the download.',
                                )}
                            </p>
                        </div>
                    </div>
                )}

                <StatGroup>
                    <Stat
                        label={__('Employees')}
                        icon={<Users className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Active')}
                        icon={<UserCheck className="size-5" />}
                        value={summary.active}
                        hint={__('Status "Aktif" in SISTER')}
                    />
                    <Stat
                        label={__('Last Download')}
                        icon={<History className="size-5" />}
                        value={
                            <span className="text-base">
                                {summary.last_synced_at
                                    ? dateTimeFormatter.format(
                                          new Date(summary.last_synced_at),
                                      )
                                    : '—'}
                            </span>
                        }
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__(
                                    'Search name, NIP, NIDN, NUPTK or ID SDM...',
                                )}
                            />
                            <Select
                                value={jenisSdm || ALL_TYPES}
                                onValueChange={(value) =>
                                    setJenisSdm(
                                        value === ALL_TYPES ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger
                                    aria-label={__('SDM Type')}
                                    className="w-full bg-background md:w-56"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={ALL_TYPES}>
                                        {__('All SDM types')}
                                    </SelectItem>
                                    {types.map((type) => (
                                        <SelectItem key={type} value={type}>
                                            {type}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </>
                    }
                    footer={
                        accounts.total > 0 && (
                            <div className="flex w-full flex-col items-center justify-between gap-3 sm:flex-row">
                                <span>
                                    {__('Showing :from–:to of :total', {
                                        from: accounts.from ?? 0,
                                        to: accounts.to ?? 0,
                                        total: accounts.total,
                                    })}
                                </span>
                                {accounts.links.length > 3 && (
                                    <div className="flex flex-wrap gap-1">
                                        {accounts.links.map((link, i) =>
                                            link.url ? (
                                                <Button
                                                    key={i}
                                                    asChild
                                                    variant={
                                                        link.active
                                                            ? 'default'
                                                            : 'outline'
                                                    }
                                                    size="sm"
                                                    className="cursor-pointer"
                                                >
                                                    <Link
                                                        href={link.url}
                                                        preserveScroll
                                                        preserveState
                                                    >
                                                        {paginationLabel(
                                                            link.label,
                                                        )}
                                                    </Link>
                                                </Button>
                                            ) : (
                                                <Button
                                                    key={i}
                                                    variant="outline"
                                                    size="sm"
                                                    disabled
                                                >
                                                    {paginationLabel(
                                                        link.label,
                                                    )}
                                                </Button>
                                            ),
                                        )}
                                    </div>
                                )}
                            </div>
                        )
                    }
                >
                    <table className="w-full min-w-[1040px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Name')}</th>
                                <th className="px-4 py-3">{__('NIP')}</th>
                                <th className="px-4 py-3">{__('NIDN')}</th>
                                <th className="px-4 py-3">{__('NUPTK')}</th>
                                <th className="px-4 py-3">{__('SDM Type')}</th>
                                <th className="px-4 py-3">
                                    {__('Employee Status')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Active Status')}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {accounts.data.length === 0 ? (
                                <tr>
                                    <td colSpan={7}>
                                        {summary.total === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <CloudDownload className="size-6" />
                                                }
                                                title={__(
                                                    'No employees downloaded yet',
                                                )}
                                                description={__(
                                                    'Download the employees from SISTER to list them here.',
                                                )}
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <Users className="size-6" />
                                                }
                                                title={__(
                                                    'No employees match your search',
                                                )}
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                accounts.data.map((account) => (
                                    <tr
                                        key={account.id}
                                        className="transition-colors hover:bg-muted/40"
                                    >
                                        <td className="px-6 py-3">
                                            <p className="font-medium text-foreground">
                                                {account.nama_sdm}
                                            </p>
                                            <p className="mt-0.5 font-mono text-[11px] break-all text-muted-foreground">
                                                {account.id_sdm}
                                            </p>
                                        </td>
                                        <td className="px-4 py-3">
                                            <Identifier value={account.nip} />
                                        </td>
                                        <td className="px-4 py-3">
                                            <Identifier value={account.nidn} />
                                        </td>
                                        <td className="px-4 py-3">
                                            <Identifier value={account.nuptk} />
                                        </td>
                                        <td className="px-4 py-3 text-foreground">
                                            {account.jenis_sdm ?? '—'}
                                        </td>
                                        <td className="px-4 py-3 text-foreground">
                                            {account.nama_status_pegawai ?? '—'}
                                        </td>
                                        <td className="px-6 py-3">
                                            {account.nama_status_aktif ? (
                                                <span
                                                    className={cn(
                                                        'inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 text-xs font-medium whitespace-nowrap',
                                                        account.nama_status_aktif ===
                                                            'Aktif'
                                                            ? 'border-primary/20 bg-primary/10 text-primary'
                                                            : 'bg-muted text-muted-foreground',
                                                    )}
                                                >
                                                    {account.nama_status_aktif}
                                                </span>
                                            ) : (
                                                <span className="text-muted-foreground/60">
                                                    —
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>
        </>
    );
}

SisterAccountsIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Accounts'), href: accountsIndex() },
        { title: __('SISTER Accounts'), href: sisterAccountsIndex() },
    ],
};
