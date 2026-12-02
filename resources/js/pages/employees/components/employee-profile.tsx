import { Link } from '@inertiajs/react';
import { Hash, Mail, Phone } from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useInitials } from '@/hooks/use-initials';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { DetailCard, DetailItem } from '@/pages/employees/components/detail-ui';
import { EmployeeStatusBadge } from '@/pages/employees/components/employee-status-badge';
import {
    formatDate,
    genderLabels,
    maritalStatusLabels,
} from '@/pages/employees/components/employee-utils';
import {
    BookListSection,
    CommunityServiceListSection,
    PublicationListSection,
    ResearchListSection,
    TrainingListSection,
} from '@/pages/employees/components/sections/activity-sections';
import { CertificationSection } from '@/pages/employees/components/sections/certification-section';
import { ClassificationHistorySection } from '@/pages/employees/components/sections/classification-history-section';
import { EducationSection } from '@/pages/employees/components/sections/education-section';
import { FamilyMemberSection } from '@/pages/employees/components/sections/family-member-section';
import { FunctionalPositionHistorySection } from '@/pages/employees/components/sections/functional-position-history-section';
import { PositionHistorySection } from '@/pages/employees/components/sections/position-history-section';
import { RankHistorySection } from '@/pages/employees/components/sections/rank-history-section';
import { show as employeeShow } from '@/routes/employees';
import type {
    EmployeeActivities,
    EmployeeDetail,
    EmployeeRank,
    FunctionalPositionOption,
    NamedRecord,
} from '@/types/hr';

const tabs = ['overview', 'career', 'education', 'academic', 'family'] as const;

type Tab = (typeof tabs)[number];

function hashTab(): Tab {
    if (typeof window === 'undefined') {
        return 'overview';
    }

    const hash = window.location.hash.replace('#', '') as Tab;

    return tabs.includes(hash) ? hash : 'overview';
}

/**
 * An employee's profile: the header and the tabs of personal and employment
 * details, career and education histories, activities and family. Used on
 * the employee page and, read-only, on the employee's own dashboard.
 */
export function EmployeeProfile({
    employee,
    activities,
    positions = [],
    functionalPositions = [],
    nomenclatureClassifications = [],
    ranks = [],
    canManage = false,
    actions,
    overviewFooter,
    syncTabWithHash = true,
    linkSupervisor = true,
    titleAs: TitleTag = 'h1',
}: {
    employee: EmployeeDetail;
    activities: EmployeeActivities;
    /** Reference data for the history forms; only needed when canManage. */
    positions?: NamedRecord[];
    functionalPositions?: FunctionalPositionOption[];
    nomenclatureClassifications?: NamedRecord[];
    ranks?: EmployeeRank[];
    /** Whether the histories can be added to, edited and deleted. */
    canManage?: boolean;
    /** Buttons shown at the right of the header. */
    actions?: ReactNode;
    /** Shown below the cards of the overview tab. */
    overviewFooter?: ReactNode;
    /** Remember the open tab in the URL hash. */
    syncTabWithHash?: boolean;
    /** Link the supervisor's name to their employee page. */
    linkSupervisor?: boolean;
    titleAs?: 'h1' | 'h2';
}) {
    const getInitials = useInitials();
    const [activeTab, setActiveTab] = useState<Tab>(() =>
        syncTabWithHash ? hashTab() : 'overview',
    );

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
        (employee.certifications?.length ?? 0) +
        activities.trainings.length;
    const academicCount =
        activities.research.length +
        activities.community_services.length +
        activities.publications.length +
        activities.books.length;

    const tabLabels: Record<Tab, { label: string; count?: number }> = {
        overview: { label: __('Overview') },
        career: { label: __('Career'), count: careerCount },
        education: {
            label: __('Education & Training'),
            count: educationCount,
        },
        academic: {
            label: __('Research & Publications'),
            count: academicCount,
        },
        family: {
            label: __('Family'),
            count: employee.family_members?.length ?? 0,
        },
    };

    function selectTab(tab: Tab): void {
        setActiveTab(tab);

        if (syncTabWithHash) {
            window.history.replaceState(window.history.state, '', `#${tab}`);
        }
    }

    return (
        <>
            {/* Profile header */}
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                <Avatar className="size-16 text-lg">
                    <AvatarFallback className="bg-muted font-semibold text-muted-foreground">
                        {getInitials(employee.name)}
                    </AvatarFallback>
                </Avatar>
                <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                        <TitleTag className="text-2xl font-semibold tracking-tight">
                            {employee.name}
                        </TitleTag>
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
                {actions && (
                    <div className="flex shrink-0 items-center gap-2">
                        {actions}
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
                            {genderLabels[employee.gender] ?? employee.gender}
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
                            {employee.marital_status
                                ? (maritalStatusLabels[
                                      employee.marital_status
                                  ] ?? employee.marital_status)
                                : undefined}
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
                            {employee.employment_type?.employment_contract.name}
                        </DetailItem>
                        <DetailItem label={__('Organization')}>
                            {employee.organization?.name}
                        </DetailItem>
                        <DetailItem label={__('Join Date')}>
                            {formatDate(employee.join_date)}
                        </DetailItem>
                        <DetailItem label={__('Supervisor')}>
                            {employee.supervisor && !linkSupervisor && (
                                <>{employee.supervisor.name}</>
                            )}
                            {employee.supervisor && linkSupervisor && (
                                <Link
                                    href={employeeShow(employee.supervisor.id)}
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
                                <DetailItem label={__('Functional Position')}>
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
                                <DetailItem label={__('Structural Position')}>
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

                    {overviewFooter && (
                        <div className="lg:col-span-2">{overviewFooter}</div>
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
                    <TrainingListSection records={activities.trainings} />
                </div>
            )}

            {activeTab === 'academic' && (
                <div className="grid gap-6">
                    <ResearchListSection records={activities.research} />
                    <CommunityServiceListSection
                        records={activities.community_services}
                    />
                    <PublicationListSection records={activities.publications} />
                    <BookListSection records={activities.books} />
                </div>
            )}

            {activeTab === 'family' && (
                <FamilyMemberSection
                    employeeId={employee.id}
                    records={employee.family_members ?? []}
                    canManage={canManage}
                />
            )}
        </>
    );
}
