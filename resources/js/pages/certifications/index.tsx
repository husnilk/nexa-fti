import { Head, router } from '@inertiajs/react';
import {
    Award,
    CalendarClock,
    CalendarX,
    Eye,
    FileText,
    MoreHorizontal,
    Pencil,
    Plus,
    ShieldCheck,
    Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import CertificationController from '@/actions/App/Http/Controllers/CertificationController';
import {
    EmptyState,
    PageHeader,
    SearchInput,
    Stat,
    StatGroup,
    TableCard,
    tableHeadRowClass,
    tableRowClass,
} from '@/components/management-ui';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useDebounce } from '@/hooks/use-debounce';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    index as certificationsIndex,
    show as certificationShow,
} from '@/routes/certifications';
import type { Certification } from '@/types/hr';
import type { EmployeeOption } from './components/certification-form-modal';
import { CertificationFormModal } from './components/certification-form-modal';
import { ValidityBadge, validityOf } from './components/certification-validity';

type PageProps = {
    certifications: Certification[];
    summary: {
        total: number;
        valid: number;
        expiring: number;
        expired: number;
    };
    expiringDays: number;
    employees: EmployeeOption[];
    filters: { search: string };
};

export default function CertificationsIndex({
    certifications,
    summary,
    expiringDays,
    employees,
    filters,
}: PageProps) {
    const getInitials = useInitials();

    const [search, setSearch] = useState(filters.search || '');
    const debouncedSearch = useDebounce(search, 400);
    const currentSearch = filters.search || '';

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<Certification | null>(null);
    const [deleting, setDeleting] = useState<Certification | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        if (debouncedSearch !== currentSearch) {
            router.get(
                certificationsIndex(),
                { search: debouncedSearch || undefined },
                { preserveState: true, preserveScroll: true, replace: true },
            );
        }
    }, [currentSearch, debouncedSearch]);

    function openForm(certification: Certification | null): void {
        setEditing(certification);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(CertificationController.destroy.url(deleting.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    return (
        <>
            <Head title={__('Certifications')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<Award />}
                    title={__('Certifications')}
                    description={__(
                        'Professional certifications employees hold, soonest to expire first.',
                    )}
                    actions={
                        <Button
                            onClick={() => openForm(null)}
                            className="cursor-pointer gap-2"
                        >
                            <Plus className="size-4" />
                            {__('Add Certification')}
                        </Button>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Certifications')}
                        icon={<Award className="size-5" />}
                        value={summary.total}
                    />
                    <Stat
                        label={__('Valid')}
                        icon={<ShieldCheck className="size-5" />}
                        value={summary.valid}
                    />
                    <Stat
                        label={__('Expiring Soon')}
                        icon={<CalendarClock className="size-5" />}
                        value={summary.expiring}
                        hint={__('Within :count days', { count: expiringDays })}
                    />
                    <Stat
                        label={__('Expired')}
                        icon={<CalendarX className="size-5" />}
                        value={summary.expired}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <SearchInput
                            value={search}
                            onChange={setSearch}
                            placeholder={__(
                                'Search certification, institution or employee...',
                            )}
                        />
                    }
                    footer={
                        certifications.length > 0 &&
                        __('Showing :count certifications', {
                            count: certifications.length,
                        })
                    }
                >
                    <table className="w-full min-w-[900px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">
                                    {__('Certification')}
                                </th>
                                <th className="px-6 py-3">{__('Employee')}</th>
                                <th className="px-6 py-3">{__('Issued')}</th>
                                <th className="px-6 py-3">{__('Expires')}</th>
                                <th className="px-6 py-3">{__('Validity')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {certifications.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        <EmptyState
                                            icon={<Award className="size-6" />}
                                            title={
                                                currentSearch
                                                    ? __(
                                                          'No certifications match your search',
                                                      )
                                                    : __(
                                                          'No certifications yet',
                                                      )
                                            }
                                            action={
                                                !currentSearch && (
                                                    <Button
                                                        variant="outline"
                                                        onClick={() =>
                                                            openForm(null)
                                                        }
                                                        className="cursor-pointer gap-2"
                                                    >
                                                        <Plus className="size-4" />
                                                        {__(
                                                            'Add Certification',
                                                        )}
                                                    </Button>
                                                )
                                            }
                                        />
                                    </td>
                                </tr>
                            ) : (
                                certifications.map((certification) => (
                                    <tr
                                        key={certification.id}
                                        onClick={() =>
                                            router.visit(
                                                certificationShow.url(
                                                    certification.id,
                                                ),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="max-w-80 px-6 py-4">
                                            <p className="flex items-center gap-1.5 truncate font-medium text-foreground">
                                                {certification.name}
                                                {certification.certificate_url && (
                                                    <FileText
                                                        className="size-3.5 shrink-0 text-muted-foreground"
                                                        aria-label={__(
                                                            'Has certificate file',
                                                        )}
                                                    />
                                                )}
                                            </p>
                                            <p className="truncate text-xs text-muted-foreground">
                                                {certification.institution}
                                                {certification.certification_number && (
                                                    <span className="font-mono">
                                                        {' '}
                                                        ·{' '}
                                                        {
                                                            certification.certification_number
                                                        }
                                                    </span>
                                                )}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="size-8">
                                                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                        {getInitials(
                                                            certification
                                                                .employee
                                                                ?.name ?? '',
                                                        )}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <span className="truncate text-foreground">
                                                    {certification.employee
                                                        ?.name ?? '—'}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatAttendanceDate(
                                                certification.issue_date,
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-foreground tabular-nums">
                                            {certification.expiry_date
                                                ? formatAttendanceDate(
                                                      certification.expiry_date,
                                                  )
                                                : '—'}
                                        </td>
                                        <td className="px-6 py-4">
                                            <ValidityBadge
                                                validity={validityOf(
                                                    certification.expiry_date,
                                                    expiringDays,
                                                )}
                                            />
                                        </td>
                                        <td
                                            className="px-6 py-4"
                                            onClick={(e) => e.stopPropagation()}
                                        >
                                            <div className="flex items-center justify-end gap-1">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            aria-label={__(
                                                                'Actions',
                                                            )}
                                                            className="size-8 cursor-pointer text-muted-foreground"
                                                        >
                                                            <MoreHorizontal className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-44"
                                                    >
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                router.visit(
                                                                    certificationShow.url(
                                                                        certification.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                openForm(
                                                                    certification,
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Pencil className="size-4" />
                                                            {__('Edit')}
                                                        </DropdownMenuItem>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuItem
                                                            onSelect={() =>
                                                                setDeleting(
                                                                    certification,
                                                                )
                                                            }
                                                            className="cursor-pointer text-destructive focus:text-destructive"
                                                        >
                                                            <Trash2 className="size-4" />
                                                            {__('Delete')}
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
            </div>

            <CertificationFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                certification={editing}
                employees={employees}
            />

            <ConfirmDeleteDialog
                open={deleting !== null}
                title={__('Delete Certification')}
                description={__(
                    'Delete the certification ":name" held by :employee? Its certificate file is removed too. This cannot be undone.',
                    {
                        name: deleting?.name ?? '',
                        employee: deleting?.employee?.name ?? '',
                    },
                )}
                processing={isDeleting}
                onCancel={() => setDeleting(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

CertificationsIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Certifications'), href: certificationsIndex() },
    ],
};
