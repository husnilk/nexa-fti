import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpen,
    CalendarRange,
    FileText,
    Landmark,
    Microscope,
    Pencil,
    Trash2,
    Wallet,
} from 'lucide-react';
import { useState } from 'react';
import ResearchController from '@/actions/App/Http/Controllers/Academic/ResearchController';
import {
    destroy as memberDestroy,
    store as memberStore,
    update as memberUpdate,
} from '@/actions/App/Http/Controllers/Academic/ResearchMemberController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import {
    PublicationTypeBadge,
    publicationTypeOf,
    publicationVenue,
} from '@/pages/publications/components/publication-utils';
import { show as publicationShow } from '@/routes/publications';
import { index as researchIndex } from '@/routes/research';
import type { AcademicPerson, Auth, Research } from '@/types';
import {
    formatPeriod,
    formatRupiah,
    ProjectStatusBadge,
} from './components/academic-utils';
import { ResearchFormModal } from './components/research-form-modal';
import { TeamMembersCard } from './components/team-members-card';

type PageProps = {
    auth: Auth;
    research: Research;
    people: AcademicPerson[];
};

export default function ResearchShow({ research, people }: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'research.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const members = research.research_members ?? [];
    const publications = research.publications ?? [];
    const hasPublications = publications.length > 0;

    function destroyResearch(): void {
        router.delete(ResearchController.destroy.url(research.id), {
            onStart: () => setIsDeleting(true),
            onFinish: () => {
                setIsDeleting(false);
                setDeleteOpen(false);
            },
        });
    }

    return (
        <>
            <Head
                title={__('Research Detail: :title', { title: research.title })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={researchIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Research')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Microscope className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {research.title}
                            </h1>
                            <ProjectStatusBadge status={research.status} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarRange className="size-3.5" />
                                {formatPeriod(
                                    research.start_date,
                                    research.end_date,
                                )}
                            </span>
                            {research.funding_source && (
                                <span className="inline-flex items-center gap-1.5">
                                    <Landmark className="size-3.5" />
                                    {research.funding_source}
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
                                disabled={hasPublications}
                                title={
                                    hasPublications
                                        ? __('Still has publications')
                                        : undefined
                                }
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
                            title={__('Funding & Timeline')}
                            icon={<Wallet className="size-4" />}
                            flush
                        >
                            <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
                                <Metric
                                    label={__('Budget')}
                                    value={formatRupiah(research.budget)}
                                />
                                <Metric
                                    label={__('Start Date')}
                                    value={formatAttendanceDate(
                                        research.start_date,
                                    )}
                                />
                                <Metric
                                    label={__('End Date')}
                                    value={
                                        research.end_date
                                            ? formatAttendanceDate(
                                                  research.end_date,
                                              )
                                            : '—'
                                    }
                                />
                                <Metric
                                    label={__('Publications')}
                                    value={publications.length}
                                />
                            </div>
                        </SectionCard>

                        <SectionCard
                            title={__('Description')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {research.description ||
                                    __('No description provided.')}
                            </p>
                        </SectionCard>

                        <SectionCard
                            title={__('Publications (:count)', {
                                count: publications.length,
                            })}
                            icon={<BookOpen className="size-4" />}
                            flush
                        >
                            {publications.length === 0 ? (
                                <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                                    {__(
                                        'No publications come from this research yet.',
                                    )}
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {publications.map((publication) => (
                                        <li key={publication.id}>
                                            <Link
                                                href={publicationShow(
                                                    publication.id,
                                                )}
                                                className="flex items-start justify-between gap-4 px-6 py-4 transition-colors hover:bg-muted/40"
                                            >
                                                <div className="min-w-0 space-y-0.5">
                                                    <p className="line-clamp-2 text-sm font-medium text-foreground">
                                                        {publication.title}
                                                    </p>
                                                    <p className="truncate text-xs text-muted-foreground">
                                                        {[
                                                            publicationVenue(
                                                                publication,
                                                            ),
                                                            formatAttendanceDate(
                                                                publication.publication_date,
                                                            ),
                                                        ]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </p>
                                                </div>
                                                <PublicationTypeBadge
                                                    type={publicationTypeOf(
                                                        publication,
                                                    )}
                                                />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <TeamMembersCard
                            members={members}
                            people={people}
                            mayManage={mayManage}
                            endpoints={{
                                parentField: 'research_id',
                                parentId: research.id,
                                storeUrl: memberStore.url(),
                                updateUrl: (id) => memberUpdate.url(id),
                                destroyUrl: (id) => memberDestroy.url(id),
                            }}
                        />
                    </div>
                </div>
            </div>

            <ResearchFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                research={research}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Research')}
                description={__(
                    'Delete the research ":title" and its member list? This cannot be undone.',
                    { title: research.title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyResearch}
            />
        </>
    );
}

ResearchShow.layout = {
    breadcrumbs: [
        { title: __('Research'), href: researchIndex() },
        { title: __('Detail'), href: '' },
    ],
};
