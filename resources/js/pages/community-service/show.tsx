import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CalendarRange,
    FileText,
    HeartHandshake,
    Landmark,
    MapPin,
    Pencil,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import CommunityServiceController from '@/actions/App/Http/Controllers/Academic/CommunityServiceController';
import {
    destroy as memberDestroy,
    store as memberStore,
    update as memberUpdate,
} from '@/actions/App/Http/Controllers/Academic/CommunityServiceMemberController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    formatPeriod,
    ProjectStatusBadge,
} from '@/pages/research/components/academic-utils';
import { TeamMembersCard } from '@/pages/research/components/team-members-card';
import { index as serviceIndex } from '@/routes/community-services';
import type { AcademicPerson, Auth, CommunityService } from '@/types';
import { CommunityServiceFormModal } from './components/community-service-form-modal';

type PageProps = {
    auth: Auth;
    communityService: CommunityService;
    people: AcademicPerson[];
};

export default function CommunityServiceShow({
    communityService,
    people,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'community_service.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const members = communityService.community_service_members ?? [];

    function destroyProject(): void {
        router.delete(
            CommunityServiceController.destroy.url(communityService.id),
            {
                onStart: () => setIsDeleting(true),
                onFinish: () => {
                    setIsDeleting(false);
                    setDeleteOpen(false);
                },
            },
        );
    }

    return (
        <>
            <Head
                title={__('Community Service Detail: :title', {
                    title: communityService.title,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={serviceIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Community Service')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <HeartHandshake className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {communityService.title}
                            </h1>
                            <ProjectStatusBadge
                                status={communityService.status}
                            />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5">
                                <MapPin className="size-3.5" />
                                {communityService.location}
                            </span>
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarRange className="size-3.5" />
                                {formatPeriod(
                                    communityService.start_date,
                                    communityService.end_date,
                                )}
                            </span>
                            {communityService.funding_source && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Landmark className="size-3.5" />
                                    {communityService.funding_source}
                                </span>
                            )}
                        </div>
                    </div>
                    {mayManage && (
                        <div className="flex shrink-0 items-center gap-2">
                            <Button
                                variant="outline"
                                onClick={() => {
                                    setFormKey((key) => key + 1);
                                    setFormOpen(true);
                                }}
                                className="cursor-pointer gap-2"
                            >
                                <Pencil className="size-4" />
                                {__('Edit')}
                            </Button>
                            <Button
                                variant="outline"
                                onClick={() => setDeleteOpen(true)}
                                className="cursor-pointer gap-2 text-destructive hover:text-destructive"
                            >
                                <Trash2 className="size-4" />
                                {__('Delete')}
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid gap-6 lg:grid-cols-3">
                    <div className="space-y-6 lg:col-span-2">
                        <SectionCard
                            title={__('Timeline')}
                            icon={<CalendarRange className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3">
                                <Metric
                                    label={__('Start Date')}
                                    value={formatAttendanceDate(
                                        communityService.start_date,
                                    )}
                                />
                                <Metric
                                    label={__('End Date')}
                                    value={
                                        communityService.end_date
                                            ? formatAttendanceDate(
                                                  communityService.end_date,
                                              )
                                            : '—'
                                    }
                                />
                                <Metric
                                    label={__('Team Members')}
                                    value={members.length}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Description')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {communityService.description ||
                                    __('No description provided.')}
                            </p>
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <TeamMembersCard
                            members={members}
                            people={people}
                            mayManage={mayManage}
                            endpoints={{
                                parentField: 'community_service_id',
                                parentId: communityService.id,
                                storeUrl: memberStore.url(),
                                updateUrl: (id) => memberUpdate.url(id),
                                destroyUrl: (id) => memberDestroy.url(id),
                            }}
                        />
                    </div>
                </div>
            </div>

            <CommunityServiceFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                project={communityService}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Community Service')}
                description={__(
                    'Delete the community service ":title" and its member list? This cannot be undone.',
                    { title: communityService.title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyProject}
            />
        </>
    );
}

CommunityServiceShow.layout = {
    breadcrumbs: [
        { title: __('Community Service'), href: serviceIndex() },
        { title: __('Detail'), href: '' },
    ],
};
