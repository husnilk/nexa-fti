import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Hash, Mail, Pencil, Phone, Trash2 } from 'lucide-react';
import { useState } from 'react';
import StudentController from '@/actions/App/Http/Controllers/Hr/StudentController';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { DetailCard, DetailItem } from '@/pages/employees/components/detail-ui';
import {
    can,
    formatDate,
    genderLabels,
    storageUrl,
} from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { StudentFormModal } from '@/pages/students/components/student-form-modal';
import { StudentStatusBadge } from '@/pages/students/components/student-status-badge';
import { religionLabels } from '@/pages/students/components/student-utils';
import { index as studentsIndex } from '@/routes/students';
import type { Auth } from '@/types';
import type { Student, StudentFormOption } from '@/types/student';

type PageProps = {
    auth: Auth;
    student: Student;
    departments: StudentFormOption[];
    advisors: StudentFormOption[];
};

const tabs = ['overview', 'address'] as const;

type Tab = (typeof tabs)[number];

function initialTab(): Tab {
    if (typeof window === 'undefined') {
        return 'overview';
    }

    const hash = window.location.hash.replace('#', '') as Tab;

    return tabs.includes(hash) ? hash : 'overview';
}

export default function StudentShow({
    auth,
    student,
    departments,
    advisors,
}: PageProps) {
    const getInitials = useInitials();
    const [activeTab, setActiveTab] = useState<Tab>(initialTab);
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const canManage = can(auth, 'students.manage');

    const tabLabels: Record<Tab, string> = {
        overview: __('Overview'),
        address: __('Address'),
    };

    function selectTab(tab: Tab): void {
        setActiveTab(tab);
        window.history.replaceState(window.history.state, '', `#${tab}`);
    }

    function confirmDelete(): void {
        router.delete(StudentController.destroy.url(student.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
        });
    }

    return (
        <>
            <Head title={student.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={studentsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Students')}
                </Link>

                {/* Profile header */}
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <Avatar className="size-16 text-lg">
                        {student.photo && (
                            <AvatarImage
                                src={storageUrl(student.photo)}
                                alt={student.name}
                                className="object-cover"
                            />
                        )}
                        <AvatarFallback className="bg-muted font-semibold text-muted-foreground">
                            {getInitials(student.name)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {student.name}
                            </h1>
                            <StudentStatusBadge status={student.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span>
                                {__('Student')}
                                {student.department &&
                                    ` · ${student.department.name}`}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">
                                    {student.reg_no}
                                </span>
                            </span>
                            <a
                                href={`mailto:${student.email}`}
                                className="inline-flex items-center gap-1.5 hover:text-foreground"
                            >
                                <Mail className="size-3.5" />
                                {student.email}
                            </a>
                            {student.phone_no && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Phone className="size-3.5" />
                                    {student.phone_no}
                                </span>
                            )}
                        </div>
                    </div>
                    {canManage && (
                        <div className="flex shrink-0 items-center gap-2">
                            <Button
                                variant="outline"
                                onClick={() => setIsEditOpen(true)}
                                className="cursor-pointer gap-2"
                            >
                                <Pencil className="size-4" />
                                {__('Edit')}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => setIsDeleteOpen(true)}
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                                {__('Delete')}
                            </Button>
                        </div>
                    )}
                </div>

                {/* Tabs */}
                <div className="border-b">
                    <nav
                        role="tablist"
                        aria-label={__('Student sections')}
                        className="-mb-px flex gap-6 overflow-x-auto"
                    >
                        {tabs.map((tab) => (
                            <button
                                key={tab}
                                type="button"
                                role="tab"
                                aria-selected={activeTab === tab}
                                onClick={() => selectTab(tab)}
                                className={cn(
                                    'inline-flex shrink-0 items-center gap-2 border-b-2 px-1 pb-3 text-sm font-medium transition-colors',
                                    activeTab === tab
                                        ? 'border-foreground text-foreground'
                                        : 'border-transparent text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {tabLabels[tab]}
                            </button>
                        ))}
                    </nav>
                </div>

                {activeTab === 'overview' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <DetailCard title={__('Personal Information')}>
                            <DetailItem label={__('Full Name')}>
                                {student.name}
                            </DetailItem>
                            <DetailItem label={__('Gender')}>
                                {genderLabels[student.gender] ?? student.gender}
                            </DetailItem>
                            <DetailItem label={__('Place of Birth')}>
                                {student.birth_place}
                            </DetailItem>
                            <DetailItem label={__('Date of Birth')}>
                                {student.birth_date &&
                                    formatDate(student.birth_date)}
                            </DetailItem>
                            <DetailItem label={__('Religion')}>
                                {religionLabels[student.religion] ??
                                    student.religion}
                            </DetailItem>
                        </DetailCard>

                        <DetailCard title={__('Academic Information')}>
                            <DetailItem
                                label={__('Registration Number (NIM)')}
                                mono
                            >
                                {student.reg_no}
                            </DetailItem>
                            <DetailItem label={__('Status')}>
                                <StudentStatusBadge status={student.status} />
                            </DetailItem>
                            <DetailItem label={__('Department')}>
                                {student.department?.name}
                            </DetailItem>
                            <DetailItem label={__('Entry Year')}>
                                {student.year}
                            </DetailItem>
                            <DetailItem label={__('Registration Date')}>
                                {student.reg_date &&
                                    formatDate(student.reg_date)}
                            </DetailItem>
                            <DetailItem label={__('Academic Advisor')}>
                                {student.advisor?.employee?.name}
                            </DetailItem>
                        </DetailCard>

                        <DetailCard title={__('Contact')}>
                            <DetailItem label={__('Personal Email')}>
                                {student.email}
                            </DetailItem>
                            <DetailItem label={__('Campus Email')}>
                                {student.campus_email}
                            </DetailItem>
                            <DetailItem label={__('Phone')}>
                                {student.phone_no}
                            </DetailItem>
                        </DetailCard>
                    </div>
                )}

                {activeTab === 'address' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        {(['home', 'current'] as const).map((kind) => (
                            <DetailCard
                                key={kind}
                                title={
                                    kind === 'home'
                                        ? __('Home Address')
                                        : __('Current Address')
                                }
                            >
                                <DetailItem
                                    label={__('Address')}
                                    className="sm:col-span-2"
                                >
                                    {student[`${kind}_address`]}
                                </DetailItem>
                                <DetailItem label={__('Town / City')}>
                                    {student[`${kind}_town`]}
                                </DetailItem>
                                <DetailItem label={__('Province')}>
                                    {student[`${kind}_province`]}
                                </DetailItem>
                                <DetailItem label={__('Postal Code')} mono>
                                    {student[`${kind}_postalcode`]}
                                </DetailItem>
                            </DetailCard>
                        ))}
                    </div>
                )}
            </div>

            <StudentFormModal
                open={isEditOpen}
                onOpenChange={setIsEditOpen}
                student={student}
                departments={departments}
                advisors={advisors}
            />

            <ConfirmDeleteDialog
                open={isDeleteOpen}
                title={__('Delete Student')}
                description={__(
                    'Are you sure you want to delete :name? This will also delete the associated user account.',
                    { name: student.name },
                )}
                processing={isDeleting}
                onCancel={() => setIsDeleteOpen(false)}
                onConfirm={confirmDelete}
            />
        </>
    );
}

StudentShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Students'), href: studentsIndex() },
        { title: __('Detail'), href: '' },
    ],
};
