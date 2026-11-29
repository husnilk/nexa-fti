import { Head, Link, router, usePage } from '@inertiajs/react';
import type { LucideIcon } from 'lucide-react';
import {
    ArrowRightLeft,
    BookOpen,
    Briefcase,
    Download,
    Eye,
    MoreHorizontal,
    Pencil,
    Plus,
    Search,
    Settings2,
    Trash2,
    UserCheck,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { EmployeeFormModal } from '@/pages/employees/components/employee-form-modal';
import { EmployeeStatusBadge } from '@/pages/employees/components/employee-status-badge';
import { can, formatDate } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { index as accountsIndex } from '@/routes/accounts';
import { index as employeeRanksIndex } from '@/routes/employee-ranks';
import { index as employeeTransfersIndex } from '@/routes/employee-transfers';
import { index as employeeTypesIndex } from '@/routes/employee-types';
import {
    exportMethod as employeesExport,
    index as employeesIndex,
    show as employeeShow,
} from '@/routes/employees';
import { index as employmentContractsIndex } from '@/routes/employment-contracts';
import { index as employmentTypesIndex } from '@/routes/employment-types';
import { index as sisterAccountsIndex } from '@/routes/sister-accounts';
import type { Auth } from '@/types';
import type { Employee } from '@/types/hr';

type PageProps = {
    auth: Auth;
    employees: Employee[];
    filters: {
        search?: string;
    };
    employmentTypes?: any[];
    functionalPositions?: any[];
    positions?: any[];
    supervisors?: any[];
    organizations?: { id: string; name: string }[];
    can?: { transfer: boolean };
};

type TypeFilter = 'all' | 'lecturer' | 'staff';
type StatusFilter = 'all' | 'active' | 'inactive';

export default function EmployeesIndex({
    employees,
    filters,
    employmentTypes = [],
    functionalPositions = [],
    positions = [],
    supervisors = [],
    organizations = [],
    can: abilities = { transfer: false },
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();

    const [search, setSearch] = useState(filters.search || '');
    const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Employee | null>(
        null,
    );
    const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(
        null,
    );
    const [isDeleting, setIsDeleting] = useState(false);

    const canManage = can(auth, 'hr.manage');
    const searchTerm = search.trim().toLowerCase();

    const filteredEmployees = employees.filter((employee) => {
        const matchesSearch =
            searchTerm === '' ||
            employee.name.toLowerCase().includes(searchTerm) ||
            employee.email.toLowerCase().includes(searchTerm) ||
            employee.emp_number.toLowerCase().includes(searchTerm);
        const matchesType =
            typeFilter === 'all' ||
            (typeFilter === 'lecturer' && !!employee.lecturer) ||
            (typeFilter === 'staff' && !!employee.staff);
        const matchesStatus =
            statusFilter === 'all' ||
            (statusFilter === 'active' && employee.status === 1) ||
            (statusFilter === 'inactive' && employee.status !== 1);

        return matchesSearch && matchesType && matchesStatus;
    });

    const hasActiveFilters =
        searchTerm !== '' || typeFilter !== 'all' || statusFilter !== 'all';

    const stats: { label: string; value: number; icon: LucideIcon }[] = [
        { label: __('Total Employees'), value: employees.length, icon: Users },
        {
            label: __('Lecturers'),
            value: employees.filter((e) => !!e.lecturer).length,
            icon: BookOpen,
        },
        {
            label: __('Staff'),
            value: employees.filter((e) => !!e.staff).length,
            icon: Briefcase,
        },
        {
            label: __('Active'),
            value: employees.filter((e) => e.status === 1).length,
            icon: UserCheck,
        },
    ];

    function resetFilters(): void {
        setSearch('');
        setTypeFilter('all');
        setStatusFilter('all');
    }

    function confirmDelete(): void {
        if (!deletingEmployee) {
            return;
        }

        router.delete(employeeShow.url(deletingEmployee.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeletingEmployee(null),
        });
    }

    return (
        <>
            <Head title={__('Employees')} />

            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6">
                {/* Header */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="space-y-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            {__('Employees')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {__(
                                'Manage all university employees — Lecturers & Staff.',
                            )}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline">
                                    <Settings2 className="size-4" />
                                    {__('Settings')}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                                    {__('HR Configuration')}
                                </DropdownMenuLabel>
                                <DropdownMenuSeparator />
                                {[
                                    {
                                        label: __('Employee Types'),
                                        href: employeeTypesIndex(),
                                    },
                                    {
                                        label: __('Employment Contracts'),
                                        href: employmentContractsIndex(),
                                    },
                                    {
                                        label: __('Employment Types'),
                                        href: employmentTypesIndex(),
                                    },
                                    {
                                        label: __('Employee Ranks'),
                                        href: employeeRanksIndex(),
                                    },
                                    ...(can(auth, 'hr.admin')
                                        ? [
                                              {
                                                  label: __('Accounts'),
                                                  href: accountsIndex(),
                                              },
                                              {
                                                  label: __('SISTER Accounts'),
                                                  href: sisterAccountsIndex(),
                                              },
                                          ]
                                        : []),
                                ].map((item) => (
                                    <DropdownMenuItem key={item.label} asChild>
                                        <Link
                                            href={item.href}
                                            className="w-full cursor-pointer"
                                        >
                                            {item.label}
                                        </Link>
                                    </DropdownMenuItem>
                                ))}
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <Button variant="outline" asChild>
                            <a
                                href={
                                    employeesExport({
                                        query: {
                                            search: search.trim() || undefined,
                                            type:
                                                typeFilter === 'all'
                                                    ? undefined
                                                    : typeFilter,
                                            status:
                                                statusFilter === 'all'
                                                    ? undefined
                                                    : statusFilter,
                                        },
                                    }).url
                                }
                            >
                                <Download className="size-4" />
                                {__('Download Excel')}
                            </a>
                        </Button>

                        {abilities.transfer && (
                            <Button variant="outline" asChild>
                                <Link href={employeeTransfersIndex()}>
                                    <ArrowRightLeft className="size-4" />
                                    {__('Transfers')}
                                </Link>
                            </Button>
                        )}

                        {canManage && (
                            <Button onClick={() => setIsCreateOpen(true)}>
                                <Plus className="size-4" />
                                {__('Add Employee')}
                            </Button>
                        )}
                    </div>
                </div>

                {/* Summary */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    {stats.map((stat) => (
                        <Card
                            key={stat.label}
                            className="flex-row items-center justify-between gap-4 px-5 py-4"
                        >
                            <div className="space-y-1">
                                <p className="text-sm text-muted-foreground">
                                    {stat.label}
                                </p>
                                <p className="text-2xl font-semibold tabular-nums">
                                    {stat.value}
                                </p>
                            </div>
                            <stat.icon className="size-5 text-muted-foreground" />
                        </Card>
                    ))}
                </div>

                {/* Table */}
                <Card className="gap-0 overflow-hidden py-0">
                    <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center md:justify-between">
                        <div className="relative w-full md:max-w-sm">
                            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="search"
                                placeholder={__('Search employees...')}
                                className="pl-9"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                aria-label={__('Search employees...')}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <Select
                                value={typeFilter}
                                onValueChange={(value) =>
                                    setTypeFilter(value as TypeFilter)
                                }
                            >
                                <SelectTrigger
                                    className="w-36"
                                    aria-label={__('Type')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Types')}
                                    </SelectItem>
                                    <SelectItem value="lecturer">
                                        {__('Lecturer')}
                                    </SelectItem>
                                    <SelectItem value="staff">
                                        {__('Staff')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <Select
                                value={statusFilter}
                                onValueChange={(value) =>
                                    setStatusFilter(value as StatusFilter)
                                }
                            >
                                <SelectTrigger
                                    className="w-36"
                                    aria-label={__('Status')}
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">
                                        {__('All Statuses')}
                                    </SelectItem>
                                    <SelectItem value="active">
                                        {__('Active')}
                                    </SelectItem>
                                    <SelectItem value="inactive">
                                        {__('Inactive')}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            {hasActiveFilters && (
                                <Button variant="ghost" onClick={resetFilters}>
                                    {__('Reset')}
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[860px] text-left text-sm">
                            <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                                <tr>
                                    <th className="px-4 py-3 font-medium">
                                        {__('Employee')}
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        {__('Employee Number')}
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        {__('Type / Category')}
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        {__('Join Date')}
                                    </th>
                                    <th className="px-4 py-3 font-medium">
                                        {__('Status')}
                                    </th>
                                    <th className="w-12 px-4 py-3">
                                        <span className="sr-only">
                                            {__('Actions')}
                                        </span>
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y">
                                {filteredEmployees.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="px-4 py-16">
                                            <div className="flex flex-col items-center gap-2 text-center">
                                                <Users className="size-6 text-muted-foreground/60" />
                                                <p className="text-sm text-muted-foreground">
                                                    {__(
                                                        'No employees found matching the filters.',
                                                    )}
                                                </p>
                                                {hasActiveFilters && (
                                                    <Button
                                                        variant="link"
                                                        size="sm"
                                                        onClick={resetFilters}
                                                    >
                                                        {__('Reset filters')}
                                                    </Button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    filteredEmployees.map((employee) => (
                                        <tr
                                            key={employee.id}
                                            className="transition-colors hover:bg-muted/30"
                                        >
                                            <td className="px-4 py-3">
                                                <Link
                                                    href={employeeShow(
                                                        employee.id,
                                                    )}
                                                    className="group flex items-center gap-3"
                                                >
                                                    <Avatar className="size-9">
                                                        <AvatarFallback className="bg-muted text-xs font-medium text-muted-foreground">
                                                            {getInitials(
                                                                employee.name,
                                                            )}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div className="min-w-0">
                                                        <p className="truncate font-medium text-foreground group-hover:underline">
                                                            {employee.name}
                                                        </p>
                                                        <p className="truncate text-xs text-muted-foreground">
                                                            {employee.email}
                                                        </p>
                                                    </div>
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                                                {employee.emp_number}
                                            </td>
                                            <td className="px-4 py-3">
                                                <p className="font-medium">
                                                    {employee.lecturer
                                                        ? __('Lecturer')
                                                        : __('Staff')}
                                                </p>
                                                {employee.employment_type && (
                                                    <p className="text-xs text-muted-foreground">
                                                        {
                                                            employee
                                                                .employment_type
                                                                .employee_type
                                                                .name
                                                        }
                                                        {' · '}
                                                        {
                                                            employee
                                                                .employment_type
                                                                .employment_contract
                                                                .name
                                                        }
                                                    </p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-muted-foreground">
                                                {formatDate(employee.join_date)}
                                            </td>
                                            <td className="px-4 py-3">
                                                <EmployeeStatusBadge
                                                    isActive={
                                                        employee.status === 1
                                                    }
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        asChild
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="size-8 text-muted-foreground"
                                                            aria-label={__(
                                                                'Actions',
                                                            )}
                                                        >
                                                            <MoreHorizontal className="size-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-40"
                                                    >
                                                        <DropdownMenuItem
                                                            asChild
                                                        >
                                                            <Link
                                                                href={employeeShow(
                                                                    employee.id,
                                                                )}
                                                                className="w-full cursor-pointer"
                                                            >
                                                                <Eye className="size-4" />
                                                                {__('View')}
                                                            </Link>
                                                        </DropdownMenuItem>
                                                        {canManage && (
                                                            <>
                                                                <DropdownMenuItem
                                                                    className="cursor-pointer"
                                                                    onSelect={() =>
                                                                        setEditingEmployee(
                                                                            employee,
                                                                        )
                                                                    }
                                                                >
                                                                    <Pencil className="size-4" />
                                                                    {__('Edit')}
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator />
                                                                <DropdownMenuItem
                                                                    variant="destructive"
                                                                    className="cursor-pointer"
                                                                    onSelect={() =>
                                                                        setDeletingEmployee(
                                                                            employee,
                                                                        )
                                                                    }
                                                                >
                                                                    <Trash2 className="size-4" />
                                                                    {__(
                                                                        'Delete',
                                                                    )}
                                                                </DropdownMenuItem>
                                                            </>
                                                        )}
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className="border-t px-4 py-3 text-xs text-muted-foreground">
                        {__('Showing :count of :total employees', {
                            count: filteredEmployees.length,
                            total: employees.length,
                        })}
                    </div>
                </Card>
            </div>

            <EmployeeFormModal
                open={isCreateOpen}
                onOpenChange={setIsCreateOpen}
                employee={null}
                employmentTypes={employmentTypes}
                functionalPositions={functionalPositions}
                positions={positions}
                supervisors={supervisors}
                organizations={organizations}
                onSuccess={resetFilters}
            />

            <EmployeeFormModal
                open={!!editingEmployee}
                onOpenChange={(open) => {
                    if (!open) {
                        setEditingEmployee(null);
                    }
                }}
                employee={editingEmployee}
                employmentTypes={employmentTypes}
                functionalPositions={functionalPositions}
                positions={positions}
                supervisors={supervisors}
                organizations={organizations}
                onSuccess={() => setEditingEmployee(null)}
            />

            <ConfirmDeleteDialog
                open={deletingEmployee !== null}
                title={__('Delete Employee')}
                description={__(
                    'Are you sure you want to delete :name? This will also delete the associated user account.',
                    { name: deletingEmployee?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeletingEmployee(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

EmployeesIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
    ],
};
