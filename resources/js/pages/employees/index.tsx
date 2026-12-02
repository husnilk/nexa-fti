import { Head, router, usePage } from '@inertiajs/react';
import {
    BookOpen,
    Briefcase,
    Download,
    Eye,
    MoreHorizontal,
    Pencil,
    Plus,
    Trash2,
    UserCheck,
    Users,
} from 'lucide-react';
import { useState } from 'react';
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
import { HrConfigurationMenu } from '@/pages/employees/components/hr-configuration-menu';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    exportMethod as employeesExport,
    index as employeesIndex,
    show as employeeShow,
} from '@/routes/employees';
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

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<Users />}
                    title={__('Employees')}
                    description={__(
                        'Manage all university employees — Lecturers & Staff.',
                    )}
                    actions={
                        <>
                            <HrConfigurationMenu current="employees" />
                            <Button
                                variant="outline"
                                asChild
                                className="cursor-pointer gap-2"
                            >
                                <a
                                    href={
                                        employeesExport({
                                            query: {
                                                search:
                                                    search.trim() || undefined,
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
                            {canManage && (
                                <Button
                                    onClick={() => setIsCreateOpen(true)}
                                    className="cursor-pointer gap-2"
                                >
                                    <Plus className="size-4" />
                                    {__('Add Employee')}
                                </Button>
                            )}
                        </>
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Employees')}
                        icon={<Users className="size-5" />}
                        value={employees.length}
                    />
                    <Stat
                        label={__('Lecturers')}
                        icon={<BookOpen className="size-5" />}
                        value={employees.filter((e) => !!e.lecturer).length}
                    />
                    <Stat
                        label={__('Staff')}
                        icon={<Briefcase className="size-5" />}
                        value={employees.filter((e) => !!e.staff).length}
                    />
                    <Stat
                        label={__('Active')}
                        icon={<UserCheck className="size-5" />}
                        value={employees.filter((e) => e.status === 1).length}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search employees...')}
                            />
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
                                    <Button
                                        variant="ghost"
                                        onClick={resetFilters}
                                        className="cursor-pointer"
                                    >
                                        {__('Reset')}
                                    </Button>
                                )}
                            </div>
                        </>
                    }
                    footer={
                        filteredEmployees.length > 0 &&
                        __('Showing :count of :total employees', {
                            count: filteredEmployees.length,
                            total: employees.length,
                        })
                    }
                >
                    <table className="w-full min-w-[860px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Employee')}</th>
                                <th className="px-6 py-3">
                                    {__('Employee Number')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Type / Category')}
                                </th>
                                <th className="px-6 py-3">{__('Join Date')}</th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {filteredEmployees.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        {employees.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <Users className="size-6" />
                                                }
                                                title={__('No employees yet')}
                                                action={
                                                    canManage && (
                                                        <Button
                                                            variant="outline"
                                                            onClick={() =>
                                                                setIsCreateOpen(
                                                                    true,
                                                                )
                                                            }
                                                            className="cursor-pointer gap-2"
                                                        >
                                                            <Plus className="size-4" />
                                                            {__('Add Employee')}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <Users className="size-6" />
                                                }
                                                title={__(
                                                    'No employees found matching the filters.',
                                                )}
                                                action={
                                                    <Button
                                                        variant="outline"
                                                        onClick={resetFilters}
                                                        className="cursor-pointer"
                                                    >
                                                        {__('Reset filters')}
                                                    </Button>
                                                }
                                            />
                                        )}
                                    </td>
                                </tr>
                            ) : (
                                filteredEmployees.map((employee) => (
                                    <tr
                                        key={employee.id}
                                        onClick={() =>
                                            router.visit(
                                                employeeShow.url(employee.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="size-9">
                                                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                        {getInitials(
                                                            employee.name,
                                                        )}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {employee.name}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {employee.email}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground tabular-nums">
                                            {employee.emp_number}
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="font-medium text-foreground">
                                                {employee.lecturer
                                                    ? __('Lecturer')
                                                    : __('Staff')}
                                            </p>
                                            {employee.employment_type && (
                                                <p className="text-xs text-muted-foreground">
                                                    {
                                                        employee.employment_type
                                                            .employee_type.name
                                                    }
                                                    {' · '}
                                                    {
                                                        employee.employment_type
                                                            .employment_contract
                                                            .name
                                                    }
                                                </p>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatDate(employee.join_date)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <EmployeeStatusBadge
                                                isActive={employee.status === 1}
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
                                                                    employeeShow.url(
                                                                        employee.id,
                                                                    ),
                                                                )
                                                            }
                                                            className="cursor-pointer"
                                                        >
                                                            <Eye className="size-4" />
                                                            {__('View')}
                                                        </DropdownMenuItem>
                                                        {canManage && (
                                                            <>
                                                                <DropdownMenuItem
                                                                    onSelect={() =>
                                                                        setEditingEmployee(
                                                                            employee,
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
                                                                        setDeletingEmployee(
                                                                            employee,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer text-destructive focus:text-destructive"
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
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </TableCard>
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
