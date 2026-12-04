import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Hash, Mail, Phone } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { EmployeeAccountsCard } from '@/pages/employees/components/employee-accounts-card';
import { EmployeeStatusBadge } from '@/pages/employees/components/employee-status-badge';
import { EmployeeSyncMenu } from '@/pages/employees/components/employee-sync-menu';
import {
    can,
    formatDate,
    genderLabels,
} from '@/pages/employees/components/employee-utils';
import { CertificationSection } from '@/pages/employees/components/sections/certification-section';
import { ClassificationHistorySection } from '@/pages/employees/components/sections/classification-history-section';
import { EducationSection } from '@/pages/employees/components/sections/education-section';
import { FamilyMemberSection } from '@/pages/employees/components/sections/family-member-section';
import { FunctionalPositionHistorySection } from '@/pages/employees/components/sections/functional-position-history-section';
import { PositionHistorySection } from '@/pages/employees/components/sections/position-history-section';
import { RankHistorySection } from '@/pages/employees/components/sections/rank-history-section';
import {
    index as employeesIndex,
    show as employeeShow,
} from '@/routes/employees';
import type { Auth } from '@/types';
import type {
    EmployeeAccountLink,
    LinkableAccount,
    SyncAccount,
} from '@/types/account';
import type {
    EmployeeDetail,
    EmployeeRank,
    FunctionalPositionOption,
    NamedRecord,
} from '@/types/hr';

type PageProps = {
    auth: Auth;
    employee: EmployeeDetail;
    positions: NamedRecord[];
    functionalPositions: FunctionalPositionOption[];
    nomenclatureClassifications: NamedRecord[];
    ranks: EmployeeRank[];
    /** The employee's accounts; null unless the user holds hr.admin. */
    employeeAccounts: EmployeeAccountLink[] | null;
    /** Every account; null unless the user holds hr.admin. */
    accounts: LinkableAccount[] | null;
    /** The accounts linked to the employee; empty unless the user can update them. */
    syncAccounts: SyncAccount[];
    can: { update: boolean; manageAccounts: boolean };
};

const tabs = ['overview', 'career', 'education', 'family'] as const;

type Tab = (typeof tabs)[number];

function initialTab(): Tab {
    if (typeof window === 'undefined') {
        return 'overview';
    }

    const hash = window.location.hash.replace('#', '') as Tab;

    return tabs.includes(hash) ? hash : 'overview';
}

export default function EmployeeShow({
    auth,
    employee,
    positions,
    functionalPositions,
    nomenclatureClassifications,
    ranks,
    employeeAccounts,
    accounts,
    syncAccounts,
    can: abilities,
}: PageProps) {
    const getInitials = useInitials();
    const [activeTab, setActiveTab] = useState<Tab>(initialTab);

    const canManage = can(auth, 'hr.manage');
    const lecturer = employee.lecturer;
    const staff = employee.staff;
    const isActive = employee.status === 1;

    const careerCount =
        (employee.rank_histories?.length ?? 0) +
        (employee.position_histories?.length ?? 0) +
        (employee.functional_histories?.length ?? 0) +
        (staff?.nomenclature_classification_histories?.length ?? 0);
    const educationCount =
        (employee.education_histories?.length ?? 0) +
        (employee.certifications?.length ?? 0);

    const tabLabels: Record<Tab, { label: string; count?: number }> = {
        overview: { label: __('Overview') },
        career: { label: __('Career'), count: careerCount },
        education: {
            label: __('Education & Certifications'),
            count: educationCount,
        },
        family: {
            label: __('Family'),
            count: employee.family_members?.length ?? 0,
        },
    };

    function selectTab(tab: Tab): void {
        setActiveTab(tab);
        window.history.replaceState(window.history.state, '', `#${tab}`);
    }

    return (
        <>
            <Head title={employee.name} />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={employeesIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Employees')}
                </Link>

                {/* Profile header */}
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <Avatar className="size-16 text-lg">
                        <AvatarFallback className="bg-muted font-semibold text-muted-foreground">
                            {getInitials(employee.name)}
                        </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {employee.name}
                            </h1>
                            <EmployeeStatusBadge isActive={isActive} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span>
                                {lecturer ? __('Lecturer') : __('Staff')}
                                {employee.employment_type &&
                                    ` · ${employee.employment_type.employee_type.name}`}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <Hash className="size-3.5" />
                                <span className="font-mono">
                                    {employee.emp_number}
                                </span>
                            </span>
                            <a
                                href={`mailto:${employee.email}`}
                                className="inline-flex items-center gap-1.5 hover:text-foreground"
                            >
                                <Mail className="size-3.5" />
                                {employee.email}
                            </a>
                            {employee.phone && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Phone className="size-3.5" />
                                    {employee.phone}
                                </span>
                            )}
                        </div>
                    </div>
                    {abilities.update && (
                        <div className="flex shrink-0 items-center gap-2">
                            <EmployeeSyncMenu
                                employeeId={employee.id}
                                accounts={syncAccounts}
                            />
                        </div>
                    )}
                </div>

                {/* Tabs */}
                <div className="border-b">
                    <nav
                        role="tablist"
                        aria-label={__('Employee sections')}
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
                                {tabLabels[tab].label}
                                {tabLabels[tab].count !== undefined && (
                                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-xs text-muted-foreground tabular-nums">
                                        {tabLabels[tab].count}
                                    </span>
                                )}
                            </button>
                        ))}
                    </nav>
                </div>

                {activeTab === 'overview' && (
                    <div className="grid gap-6 lg:grid-cols-2">
                        <DetailCard title={__('Personal Information')}>
                            <DetailItem label={__('Full Name')}>
                                {employee.name}
                            </DetailItem>
                            <DetailItem label={__('Gender')}>
                                {genderLabels[employee.gender] ??
                                    employee.gender}
                            </DetailItem>
                            <DetailItem label={__('Place of Birth')}>
                                {employee.birth_place}
                            </DetailItem>
                            <DetailItem label={__('Date of Birth')}>
                                {employee.birth_date &&
                                    formatDate(employee.birth_date)}
                            </DetailItem>
                            <DetailItem label={__('Religion')}>
                                {employee.religion}
                            </DetailItem>
                            <DetailItem label={__('Marital Status')}>
                                {employee.marital_status}
                            </DetailItem>
                            <DetailItem label={__('ID Card Number (NIK)')} mono>
                                {employee.id_card_number}
                            </DetailItem>
                            <DetailItem label={__('Tax ID (NPWP)')} mono>
                                {employee.tax_id_number}
                            </DetailItem>
                        </DetailCard>

                        <DetailCard title={__('Employment')}>
                            <DetailItem label={__('Employee Number')} mono>
                                {employee.emp_number}
                            </DetailItem>
                            <DetailItem label={__('Status')}>
                                <EmployeeStatusBadge isActive={isActive} />
                            </DetailItem>
                            <DetailItem label={__('Employee Type')}>
                                {employee.employment_type?.employee_type.name}
                            </DetailItem>
                            <DetailItem label={__('Employment Contract')}>
                                {
                                    employee.employment_type
                                        ?.employment_contract.name
                                }
                            </DetailItem>
                            <DetailItem label={__('Organization')}>
                                {employee.organization?.name}
                            </DetailItem>
                            <DetailItem label={__('Join Date')}>
                                {formatDate(employee.join_date)}
                            </DetailItem>
                            <DetailItem label={__('Supervisor')}>
                                {employee.supervisor && (
                                    <Link
                                        href={employeeShow(
                                            employee.supervisor.id,
                                        )}
                                        className="underline-offset-4 hover:underline"
                                    >
                                        {employee.supervisor.name}
                                    </Link>
                                )}
                            </DetailItem>
                        </DetailCard>

                        <DetailCard
                            title={
                                lecturer
                                    ? __('Academic Profile')
                                    : __('Staff Profile')
                            }
                        >
                            {lecturer ? (
                                <>
                                    <DetailItem label={__('Academic Rank')}>
                                        {lecturer.academic_rank}
                                    </DetailItem>
                                    <DetailItem
                                        label={__('Functional Position')}
                                    >
                                        {lecturer.functional_position?.name}
                                    </DetailItem>
                                    <DetailItem label="NUPTK" mono>
                                        {lecturer.nuptk}
                                    </DetailItem>
                                    <DetailItem
                                        label={__('Expertise')}
                                        className="sm:col-span-2"
                                    >
                                        {lecturer.expertise}
                                    </DetailItem>
                                </>
                            ) : (
                                <>
                                    <DetailItem
                                        label={__('Structural Position')}
                                    >
                                        {staff?.position?.name}
                                    </DetailItem>
                                    <DetailItem
                                        label={__('Key Skills')}
                                        className="sm:col-span-2"
                                    >
                                        {staff?.skills}
                                    </DetailItem>
                                </>
                            )}
                        </DetailCard>

                        <DetailCard title={__('Contact')}>
                            <DetailItem label={__('Email')}>
                                {employee.email}
                            </DetailItem>
                            <DetailItem label={__('Phone')}>
                                {employee.phone}
                            </DetailItem>
                            <DetailItem
                                label={__('Address')}
                                className="sm:col-span-2"
                            >
                                {employee.address}
                            </DetailItem>
                        </DetailCard>

                        {abilities.manageAccounts &&
                            employeeAccounts &&
                            accounts && (
                                <div className="lg:col-span-2">
                                    <EmployeeAccountsCard
                                        employeeId={employee.id}
                                        links={employeeAccounts}
                                        accounts={accounts}
                                    />
                                </div>
                            )}
                    </div>
                )}

                {activeTab === 'career' && (
                    <div className="grid gap-6">
                        <RankHistorySection
                            employeeId={employee.id}
                            records={employee.rank_histories ?? []}
                            ranks={ranks}
                            canManage={canManage}
                        />
                        {lecturer && (
                            <FunctionalPositionHistorySection
                                employeeId={employee.id}
                                records={employee.functional_histories ?? []}
                                functionalPositions={functionalPositions}
                                canManage={canManage}
                            />
                        )}
                        {staff && (
                            <ClassificationHistorySection
                                staffId={staff.id}
                                records={
                                    staff.nomenclature_classification_histories ??
                                    []
                                }
                                classifications={nomenclatureClassifications}
                                canManage={canManage}
                            />
                        )}
                        <PositionHistorySection
                            employeeId={employee.id}
                            records={employee.position_histories ?? []}
                            positions={positions}
                            canManage={canManage}
                        />
                    </div>
                )}

                {activeTab === 'education' && (
                    <div className="grid gap-6">
                        <EducationSection
                            employeeId={employee.id}
                            records={employee.education_histories ?? []}
                            canManage={canManage}
                        />
                        <CertificationSection
                            employeeId={employee.id}
                            records={employee.certifications ?? []}
                            canManage={canManage}
                        />
                    </div>
                )}

                {activeTab === 'family' && (
                    <FamilyMemberSection
                        employeeId={employee.id}
                        records={employee.family_members ?? []}
                        canManage={canManage}
                    />
                )}
            </div>
        </>
    );
}

function DetailCard({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <Card className="gap-0 py-0">
            <CardHeader className="border-b px-5 py-4">
                <CardTitle className="text-sm font-semibold">{title}</CardTitle>
            </CardHeader>
            <CardContent className="px-5 py-4">
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                    {children}
                </dl>
            </CardContent>
        </Card>
    );
}

function DetailItem({
    label,
    mono = false,
    className,
    children,
}: {
    label: string;
    mono?: boolean;
    className?: string;
    children?: ReactNode;
}) {
    const isEmpty =
        children === null ||
        children === undefined ||
        children === '' ||
        children === false;

    return (
        <div className={cn('min-w-0 space-y-1', className)}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd
                className={cn(
                    'text-sm break-words text-foreground',
                    mono && 'font-mono',
                    isEmpty && 'text-muted-foreground',
                )}
            >
                {isEmpty ? '—' : children}
            </dd>
        </div>
    );
}

EmployeeShow.layout = {
    breadcrumbs: [
        { title: __('HR'), href: '#' },
        { title: __('Employees'), href: employeesIndex() },
        { title: __('Detail'), href: '' },
    ],
};
