import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    BookOpen,
    CalendarDays,
    ExternalLink,
    FileText,
    Fingerprint,
    Microscope,
    Newspaper,
    Pencil,
    Presentation,
    Trash2,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useState } from 'react';
import PublicationController from '@/actions/App/Http/Controllers/Academic/PublicationController';
import { SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { __ } from '@/lib/i18n';
import { formatAttendanceDate } from '@/pages/employee-attendances/components/attendance-utils';
import { can } from '@/pages/employees/components/employee-utils';
import { ConfirmDeleteDialog } from '@/pages/employees/components/record-ui';
import { ProjectStatusBadge } from '@/pages/research/components/academic-utils';
import { index as publicationsIndex } from '@/routes/publications';
import { show as researchShow } from '@/routes/research';
import type { AcademicPerson, Auth, Publication } from '@/types';
import { AuthorsCard } from './components/authors-card';
import type { ResearchOption } from './components/publication-form-modal';
import { PublicationFormModal } from './components/publication-form-modal';
import { PublicationTypeBadge } from './components/publication-utils';

type PageProps = {
    auth: Auth;
    publication: Publication;
    people: AcademicPerson[];
    researchProjects: ResearchOption[];
};

/** A labelled value in a details card. */
function Detail({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="space-y-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </dt>
            <dd className="text-sm text-foreground">{children || '—'}</dd>
        </div>
    );
}

export default function PublicationShow({
    publication,
    people,
    researchProjects,
}: PageProps) {
    const { auth } = usePage<PageProps>().props;
    const mayManage = can(auth, 'publication.manage');

    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    const journal = publication.journal_publication;
    const conference = publication.conference_proceeding;
    const authors = publication.publication_authors ?? [];
    const doiUrl = publication.doi
        ? `https://doi.org/${publication.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}`
        : null;

    function destroyPublication(): void {
        router.delete(PublicationController.destroy.url(publication.id), {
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
                title={__('Publication Detail: :title', {
                    title: publication.title,
                })}
            />

            <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6">
                <Link
                    href={publicationsIndex()}
                    className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                >
                    <ArrowLeft className="size-4" />
                    {__('Back to Publications')}
                </Link>

                <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
                    <span className="flex size-16 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <BookOpen className="size-7" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {publication.title}
                            </h1>
                            <PublicationTypeBadge type={publication.type} />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
                            <span className="inline-flex items-center gap-1.5 tabular-nums">
                                <CalendarDays className="size-3.5" />
                                {formatAttendanceDate(
                                    publication.publication_date,
                                )}
                            </span>
                            {doiUrl && (
                                <a
                                    href={doiUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 font-mono hover:text-foreground hover:underline"
                                >
                                    <Fingerprint className="size-3.5" />
                                    {publication.doi}
                                </a>
                            )}
                            {publication.url && (
                                <a
                                    href={publication.url}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
                                >
                                    <ExternalLink className="size-3.5" />
                                    {__('Visit Publication')}
                                </a>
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
                        {journal && (
                            <SectionCard
                                title={__('Journal Details')}
                                icon={<Newspaper className="size-4" />}
                            >
                                <dl className="grid gap-6 sm:grid-cols-2">
                                    <Detail label={__('Journal Name')}>
                                        {journal.journal_name}
                                    </Detail>
                                    <Detail label={__('Publisher')}>
                                        {journal.publisher}
                                    </Detail>
                                    <Detail
                                        label={__('Volume / Issue / Pages')}
                                    >
                                        {[
                                            journal.volume &&
                                                __('Vol. :volume', {
                                                    volume: journal.volume,
                                                }),
                                            journal.issue &&
                                                __('No. :issue', {
                                                    issue: journal.issue,
                                                }),
                                            journal.pages &&
                                                __('pp. :pages', {
                                                    pages: journal.pages,
                                                }),
                                        ]
                                            .filter(Boolean)
                                            .join(', ')}
                                    </Detail>
                                    <Detail label="ISSN">
                                        {journal.issn && (
                                            <span className="font-mono">
                                                {journal.issn}
                                            </span>
                                        )}
                                    </Detail>
                                    <Detail label={__('Indexing')}>
                                        {journal.indexing}
                                    </Detail>
                                    <Detail label={__('Quartile')}>
                                        {journal.quartile}
                                    </Detail>
                                </dl>
                            </SectionCard>
                        )}

                        {conference && (
                            <SectionCard
                                title={__('Conference Details')}
                                icon={<Presentation className="size-4" />}
                            >
                                <dl className="grid gap-6 sm:grid-cols-2">
                                    <Detail label={__('Conference Name')}>
                                        {conference.conference_name}
                                    </Detail>
                                    <Detail label={__('Location')}>
                                        {conference.conference_location}
                                    </Detail>
                                    <Detail label={__('Conference Date')}>
                                        {conference.conference_date &&
                                            formatAttendanceDate(
                                                conference.conference_date,
                                            )}
                                    </Detail>
                                    <Detail label={__('Publisher')}>
                                        {conference.publisher}
                                    </Detail>
                                    <Detail label="ISBN">
                                        {conference.isbn && (
                                            <span className="font-mono">
                                                {conference.isbn}
                                            </span>
                                        )}
                                    </Detail>
                                    <Detail label={__('Pages')}>
                                        {conference.pages}
                                    </Detail>
                                    <Detail label={__('Indexing')}>
                                        {conference.indexing}
                                    </Detail>
                                </dl>
                            </SectionCard>
                        )}

                        <SectionCard
                            title={__('Abstract')}
                            icon={<FileText className="size-4" />}
                        >
                            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                                {publication.abstract ||
                                    __('No abstract provided.')}
                            </p>
                        </SectionCard>
                    </div>

                    <div className="space-y-6">
                        <AuthorsCard
                            publicationId={publication.id}
                            authors={authors}
                            people={people}
                            mayManage={mayManage}
                        />

                        <SectionCard
                            title={__('Related Research')}
                            icon={<Microscope className="size-4" />}
                        >
                            {publication.research ? (
                                <div className="space-y-2">
                                    <Link
                                        href={researchShow(
                                            publication.research.id,
                                        )}
                                        className="block text-sm font-medium text-foreground hover:underline"
                                    >
                                        {publication.research.title}
                                    </Link>
                                    <ProjectStatusBadge
                                        status={publication.research.status}
                                    />
                                </div>
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {__('Not linked to a research project.')}
                                </p>
                            )}
                        </SectionCard>
                    </div>
                </div>
            </div>

            <PublicationFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                publication={publication}
                researchProjects={researchProjects}
            />

            <ConfirmDeleteDialog
                open={deleteOpen}
                title={__('Delete Publication')}
                description={__(
                    'Delete the publication ":title" and its author list? This cannot be undone.',
                    { title: publication.title },
                )}
                processing={isDeleting}
                onCancel={() => setDeleteOpen(false)}
                onConfirm={destroyPublication}
            />
        </>
    );
}

PublicationShow.layout = {
    breadcrumbs: [
        { title: __('Publications'), href: publicationsIndex() },
        { title: __('Detail'), href: '' },
    ],
};
