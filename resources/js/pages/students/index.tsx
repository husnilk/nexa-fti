import { Head, router, usePage } from '@inertiajs/react';
import {
    Eye,
    GraduationCap,
    MoreHorizontal,
    Pencil,
    Plane,
    Plus,
    Trash2,
    UserCheck,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import StudentController from '@/actions/App/Http/Controllers/Hr/StudentController';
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
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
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
import {
    can,
    formatDate,
    storageUrl,
} from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { StudentFormModal } from '@/pages/students/components/student-form-modal';
import { StudentStatusBadge } from '@/pages/students/components/student-status-badge';
import {
    studentStatuses,
    studentStatusLabels,
} from '@/pages/students/components/student-utils';
import { index as studentsIndex, show as studentShow } from '@/routes/students';
import type { Auth } from '@/types';
import type {
    Student,
    StudentFormOption,
    StudentStatus,
} from '@/types/student';

type PageProps = {
    auth: Auth;
    students: Student[];
    filters: {
        search?: string;
    };
    departments: StudentFormOption[];
    advisors: StudentFormOption[];
};

type StatusFilter = 'all' | StudentStatus;

export default function StudentsIndex({
    students,
    filters,
    departments,
    advisors,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const getInitials = useInitials();

    const [search, setSearch] = useState(filters.search || '');
    const [departmentFilter, setDepartmentFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
    const [isCreateOpen, setIsCreateOpen] = useState(false);
    const [editingStudent, setEditingStudent] = useState<Student | null>(null);
    const [deletingStudent, setDeletingStudent] = useState<Student | null>(
        null,
    );
    const [isDeleting, setIsDeleting] = useState(false);

    const canManage = can(auth, 'students.manage');
    const searchTerm = search.trim().toLowerCase();

    const studentDepartments = departments.filter((department) =>
        students.some((student) => student.department_id === department.id),
    );

    const filteredStudents = students.filter((student) => {
        const matchesSearch =
            searchTerm === '' ||
            student.name.toLowerCase().includes(searchTerm) ||
            student.email.toLowerCase().includes(searchTerm) ||
            student.reg_no.toLowerCase().includes(searchTerm);
        const matchesDepartment =
            departmentFilter === 'all' ||
            student.department_id === departmentFilter;
        const matchesStatus =
            statusFilter === 'all' || student.status === statusFilter;

        return matchesSearch && matchesDepartment && matchesStatus;
    });

    const hasActiveFilters =
        searchTerm !== '' ||
        departmentFilter !== 'all' ||
        statusFilter !== 'all';

    function resetFilters(): void {
        setSearch('');
        setDepartmentFilter('all');
        setStatusFilter('all');
    }

    function countByStatus(status: StudentStatus): number {
        return students.filter((student) => student.status === status).length;
    }

    function confirmDelete(): void {
        if (!deletingStudent) {
            return;
        }

        router.delete(StudentController.destroy.url(deletingStudent.id), {
            preserveScroll: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeletingStudent(null),
        });
    }

    return (
        <>
            <Head title={__('Students')} />

            <div className="container mx-auto max-w-7xl space-y-6 px-4 py-8">
                <PageHeader
                    icon={<GraduationCap />}
                    title={__('Students')}
                    description={__(
                        'Manage student database and academic profiles',
                    )}
                    actions={
                        canManage && (
                            <Button
                                onClick={() => setIsCreateOpen(true)}
                                className="cursor-pointer gap-2"
                            >
                                <Plus className="size-4" />
                                {__('Add Student')}
                            </Button>
                        )
                    }
                />

                <StatGroup columns={4}>
                    <Stat
                        label={__('Total Students')}
                        icon={<Users className="size-5" />}
                        value={students.length}
                    />
                    <Stat
                        label={__('Active')}
                        icon={<UserCheck className="size-5" />}
                        value={countByStatus('active')}
                    />
                    <Stat
                        label={__('Graduated')}
                        icon={<GraduationCap className="size-5" />}
                        value={countByStatus('graduated')}
                    />
                    <Stat
                        label={__('On Leave')}
                        icon={<Plane className="size-5" />}
                        value={countByStatus('on_leave')}
                    />
                </StatGroup>

                <TableCard
                    toolbar={
                        <>
                            <SearchInput
                                value={search}
                                onChange={setSearch}
                                placeholder={__('Search students...')}
                            />
                            <div className="flex flex-wrap items-center gap-2">
                                <Select
                                    value={departmentFilter}
                                    onValueChange={setDepartmentFilter}
                                >
                                    <SelectTrigger
                                        className="w-48"
                                        aria-label={__('Department')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            {__('All Departments')}
                                        </SelectItem>
                                        {studentDepartments.map(
                                            (department) => (
                                                <SelectItem
                                                    key={department.id}
                                                    value={department.id}
                                                >
                                                    {department.name}
                                                </SelectItem>
                                            ),
                                        )}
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
                                        {studentStatuses.map((status) => (
                                            <SelectItem
                                                key={status}
                                                value={status}
                                            >
                                                {studentStatusLabels[status]}
                                            </SelectItem>
                                        ))}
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
                        filteredStudents.length > 0 &&
                        __('Showing :count of :total students', {
                            count: filteredStudents.length,
                            total: students.length,
                        })
                    }
                >
                    <table className="w-full min-w-[860px] border-collapse text-left">
                        <thead>
                            <tr className={tableHeadRowClass}>
                                <th className="px-6 py-3">{__('Student')}</th>
                                <th className="px-6 py-3">
                                    {__('Registration Number')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Department')}
                                </th>
                                <th className="px-6 py-3">
                                    {__('Registration Date')}
                                </th>
                                <th className="px-6 py-3">{__('Status')}</th>
                                <th className="w-16 px-6 py-3">
                                    <span className="sr-only">
                                        {__('Actions')}
                                    </span>
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y text-sm">
                            {filteredStudents.length === 0 ? (
                                <tr>
                                    <td colSpan={6}>
                                        {students.length === 0 ? (
                                            <EmptyState
                                                icon={
                                                    <GraduationCap className="size-6" />
                                                }
                                                title={__('No students yet')}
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
                                                            {__('Add Student')}
                                                        </Button>
                                                    )
                                                }
                                            />
                                        ) : (
                                            <EmptyState
                                                icon={
                                                    <GraduationCap className="size-6" />
                                                }
                                                title={__(
                                                    'No students found matching the filters.',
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
                                filteredStudents.map((student) => (
                                    <tr
                                        key={student.id}
                                        onClick={() =>
                                            router.visit(
                                                studentShow.url(student.id),
                                            )
                                        }
                                        className={tableRowClass}
                                    >
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-3">
                                                <Avatar className="size-9">
                                                    {student.photo && (
                                                        <AvatarImage
                                                            src={storageUrl(
                                                                student.photo,
                                                            )}
                                                            alt={student.name}
                                                        />
                                                    )}
                                                    <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                                                        {getInitials(
                                                            student.name,
                                                        )}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-foreground">
                                                        {student.name}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {student.email}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 font-mono text-xs text-muted-foreground tabular-nums">
                                            {student.reg_no}
                                        </td>
                                        <td className="px-6 py-4">
                                            <p className="font-medium text-foreground">
                                                {student.department?.name ??
                                                    '—'}
                                            </p>
                                            <p className="text-xs text-muted-foreground">
                                                {__('Class of :year', {
                                                    year: student.year,
                                                })}
                                            </p>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatDate(student.reg_date)}
                                        </td>
                                        <td className="px-6 py-4">
                                            <StudentStatusBadge
                                                status={student.status}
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
                                                                    studentShow.url(
                                                                        student.id,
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
                                                                        setEditingStudent(
                                                                            student,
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
                                                                        setDeletingStudent(
                                                                            student,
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

            <StudentFormModal
                open={isCreateOpen}
                onOpenChange={setIsCreateOpen}
                student={null}
                departments={departments}
                advisors={advisors}
                onSuccess={resetFilters}
            />

            <StudentFormModal
                open={!!editingStudent}
                onOpenChange={(open) => {
                    if (!open) {
                        setEditingStudent(null);
                    }
                }}
                student={editingStudent}
                departments={departments}
                advisors={advisors}
                onSuccess={() => setEditingStudent(null)}
            />

            <ConfirmDeleteDialog
                open={deletingStudent !== null}
                title={__('Delete Student')}
                description={__(
                    'Are you sure you want to delete :name? This will also delete the associated user account.',
                    { name: deletingStudent?.name ?? '' },
                )}
                processing={isDeleting}
                onCancel={() => setDeletingStudent(null)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

StudentsIndex.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Students'), href: studentsIndex() },
    ],
};
