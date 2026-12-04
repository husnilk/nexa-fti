import { Link, usePage } from '@inertiajs/react';
import type { InertiaLinkProps } from '@inertiajs/react';
import {
    BookOpen,
    FileText,
    GraduationCap,
    HeartHandshake,
    Microscope,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { __ } from '@/lib/i18n';
import { can } from '@/pages/employees/components/employee-utils';
import {
    formatDate,
    formatDateRange,
} from '@/pages/employees/components/employee-utils';
import {
    RecordItem,
    RecordSection,
} from '@/pages/employees/components/record-ui';
import { show as bookShow } from '@/routes/books';
import { show as communityServiceShow } from '@/routes/community-services';
import { show as publicationShow } from '@/routes/publications';
import { show as researchShow } from '@/routes/research';
import { show as trainingShow } from '@/routes/trainings';
import type { Auth } from '@/types';
import type { EmployeeActivities } from '@/types/hr';

/*
 * Read-only lists of the employee's activities. Each record is managed in its
 * own module, so a title links to the record's page there.
 */

const statusLabels: Record<'proposed' | 'ongoing' | 'completed', string> = {
    proposed: __('Proposed'),
    ongoing: __('Ongoing'),
    completed: __('Completed'),
};

/**
 * A record's title, linking to its page when the viewer may open it there.
 */
function TitleLink({
    href,
    permission,
    children,
}: {
    href: InertiaLinkProps['href'];
    permission: string;
    children: ReactNode;
}) {
    const { auth } = usePage<{ auth: Auth }>().props;

    if (!can(auth, permission)) {
        return <>{children}</>;
    }

    return (
        <Link href={href} className="hover:underline">
            {children}
        </Link>
    );
}

function Badges({
    source,
    children,
}: {
    source: string | null;
    children?: ReactNode;
}) {
    return (
        <>
            {children}
            {source && (
                <Badge variant="outline" className="text-xs font-normal">
                    {source}
                </Badge>
            )}
        </>
    );
}

export function TrainingListSection({
    records,
}: {
    records: EmployeeActivities['trainings'];
}) {
    return (
        <RecordSection
            title={__('Trainings')}
            description={__('Training courses the employee has taken.')}
            icon={GraduationCap}
            isEmpty={records.length === 0}
            emptyMessage={__('No trainings recorded yet.')}
        >
            {records.map((record) => (
                <RecordItem
                    key={record.id}
                    title={
                        <TitleLink
                            href={trainingShow(record.id)}
                            permission="training.view"
                        >
                            {record.title}
                        </TitleLink>
                    }
                    badge={<Badges source={record.source} />}
                    subtitle={record.provider}
                    meta={[
                        {
                            label: __('Period'),
                            value: formatDateRange(
                                record.start_date,
                                record.end_date,
                            ),
                        },
                        ...(record.location
                            ? [
                                  {
                                      label: __('Location'),
                                      value: record.location,
                                  },
                              ]
                            : []),
                        ...(record.hours
                            ? [{ label: __('Hours'), value: record.hours }]
                            : []),
                    ]}
                />
            ))}
        </RecordSection>
    );
}

export function ResearchListSection({
    records,
}: {
    records: EmployeeActivities['research'];
}) {
    return (
        <RecordSection
            title={__('Research')}
            description={__('Research the employee took part in.')}
            icon={Microscope}
            isEmpty={records.length === 0}
            emptyMessage={__('No research recorded yet.')}
        >
            {records.map((record) => (
                <RecordItem
                    key={record.id}
                    title={
                        <TitleLink
                            href={researchShow(record.id)}
                            permission="research.view"
                        >
                            {record.title}
                        </TitleLink>
                    }
                    badge={
                        <Badges source={record.source}>
                            <Badge variant="secondary" className="text-xs">
                                {statusLabels[record.status]}
                            </Badge>
                        </Badges>
                    }
                    meta={[
                        {
                            label: __('Role'),
                            value: record.research_members[0]?.role ?? '—',
                        },
                        {
                            label: __('Period'),
                            value: formatDateRange(
                                record.start_date,
                                record.end_date,
                            ),
                        },
                        {
                            label: __('Funding Source'),
                            value: record.funding_source ?? '—',
                        },
                    ]}
                />
            ))}
        </RecordSection>
    );
}

export function CommunityServiceListSection({
    records,
}: {
    records: EmployeeActivities['community_services'];
}) {
    return (
        <RecordSection
            title={__('Community Service')}
            description={__('Community service the employee took part in.')}
            icon={HeartHandshake}
            isEmpty={records.length === 0}
            emptyMessage={__('No community service recorded yet.')}
        >
            {records.map((record) => (
                <RecordItem
                    key={record.id}
                    title={
                        <TitleLink
                            href={communityServiceShow(record.id)}
                            permission="community_service.view"
                        >
                            {record.title}
                        </TitleLink>
                    }
                    badge={
                        <Badges source={record.source}>
                            <Badge variant="secondary" className="text-xs">
                                {statusLabels[record.status]}
                            </Badge>
                        </Badges>
                    }
                    subtitle={record.location}
                    meta={[
                        {
                            label: __('Role'),
                            value:
                                record.community_service_members[0]?.role ??
                                '—',
                        },
                        {
                            label: __('Period'),
                            value: formatDateRange(
                                record.start_date,
                                record.end_date,
                            ),
                        },
                        {
                            label: __('Funding Source'),
                            value: record.funding_source ?? '—',
                        },
                    ]}
                />
            ))}
        </RecordSection>
    );
}

export function PublicationListSection({
    records,
}: {
    records: EmployeeActivities['publications'];
}) {
    return (
        <RecordSection
            title={__('Publications')}
            description={__(
                'Journal articles and proceedings the employee authored.',
            )}
            icon={FileText}
            isEmpty={records.length === 0}
            emptyMessage={__('No publications recorded yet.')}
        >
            {records.map((record) => {
                const journal = record.journal_publication;
                const proceeding = record.conference_proceeding;

                return (
                    <RecordItem
                        key={record.id}
                        title={
                            <TitleLink
                                href={publicationShow(record.id)}
                                permission="publication.view"
                            >
                                {record.title}
                            </TitleLink>
                        }
                        badge={
                            <Badges source={record.source}>
                                {(journal || proceeding) && (
                                    <Badge
                                        variant="secondary"
                                        className="text-xs"
                                    >
                                        {journal
                                            ? __('Journal')
                                            : __('Proceeding')}
                                    </Badge>
                                )}
                                {journal?.quartile && (
                                    <Badge
                                        variant="secondary"
                                        className="text-xs"
                                    >
                                        {journal.quartile}
                                    </Badge>
                                )}
                            </Badges>
                        }
                        subtitle={
                            journal?.journal_name ?? proceeding?.conference_name
                        }
                        meta={[
                            {
                                label: __('Published'),
                                value: formatDate(record.publication_date),
                            },
                            ...(record.doi
                                ? [
                                      {
                                          label: 'DOI',
                                          value: (
                                              <a
                                                  href={`https://doi.org/${record.doi}`}
                                                  target="_blank"
                                                  rel="noreferrer"
                                                  className="hover:underline"
                                              >
                                                  {record.doi}
                                              </a>
                                          ),
                                      },
                                  ]
                                : []),
                        ]}
                    />
                );
            })}
        </RecordSection>
    );
}

export function BookListSection({
    records,
}: {
    records: EmployeeActivities['books'];
}) {
    return (
        <RecordSection
            title={__('Books')}
            description={__('Books the employee authored.')}
            icon={BookOpen}
            isEmpty={records.length === 0}
            emptyMessage={__('No books recorded yet.')}
        >
            {records.map((record) => (
                <RecordItem
                    key={record.id}
                    title={
                        <TitleLink
                            href={bookShow(record.id)}
                            permission="book.view"
                        >
                            {record.title}
                        </TitleLink>
                    }
                    badge={
                        <Badges source={record.source}>
                            <Badge variant="secondary" className="text-xs">
                                {record.type}
                            </Badge>
                        </Badges>
                    }
                    subtitle={record.publisher}
                    meta={[
                        {
                            label: __('Year'),
                            value: record.publication_year ?? '—',
                        },
                        ...(record.isbn
                            ? [{ label: 'ISBN', value: record.isbn }]
                            : []),
                    ]}
                />
            ))}
        </RecordSection>
    );
}
