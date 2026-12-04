import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import PublicationController from '@/actions/App/Http/Controllers/Academic/PublicationController';
import InputError from '@/components/input-error';
import { SegmentedControl } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import { dateOf } from '@/pages/employee-attendances/components/attendance-utils';
import type { Publication } from '@/types';

export type ResearchOption = { id: string; title: string };

type Venue = 'journal' | 'conference';

const NO_RESEARCH = 'none';

/** A labelled text input bound to one form field. */
function TextField({
    id,
    label,
    value,
    onChange,
    error,
    required = false,
    type = 'text',
    placeholder,
}: {
    id: string;
    label: ReactNode;
    value: string;
    onChange: (value: string) => void;
    error?: string;
    required?: boolean;
    type?: string;
    placeholder?: string;
}) {
    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>{label}</Label>
            <Input
                id={id}
                type={type}
                value={value}
                onChange={(e) => onChange(e.target.value)}
                required={required}
                placeholder={placeholder}
            />
            <InputError message={error} />
        </div>
    );
}

/**
 * Add or edit a journal article or conference paper. Switching the type keeps
 * the shared fields and swaps the venue details. Mount with a fresh `key` per
 * open.
 */
export function PublicationFormModal({
    open,
    onOpenChange,
    publication,
    researchProjects,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    publication: Publication | null;
    researchProjects: ResearchOption[];
}) {
    const journal = publication?.journal_publication;
    const conference = publication?.conference_proceeding;
    const venueDetails = journal ?? conference;

    const { data, setData, post, patch, processing, errors } = useForm({
        type: (conference ? 'conference' : 'journal') as Venue,
        title: publication?.title ?? '',
        publication_date: publication
            ? dateOf(publication.publication_date)
            : '',
        doi: publication?.doi ?? '',
        url: publication?.url ?? '',
        abstract: publication?.abstract ?? '',
        research_id: publication?.research_id ?? '',
        publisher: venueDetails?.publisher ?? '',
        pages: venueDetails?.pages ?? '',
        indexing: venueDetails?.indexing ?? '',
        journal_name: journal?.journal_name ?? '',
        issn: journal?.issn ?? '',
        volume: journal?.volume ?? '',
        issue: journal?.issue ?? '',
        quartile: journal?.quartile ?? '',
        conference_name: conference?.conference_name ?? '',
        conference_location: conference?.conference_location ?? '',
        conference_date: conference?.conference_date
            ? dateOf(conference.conference_date)
            : '',
        isbn: conference?.isbn ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (publication) {
            patch(PublicationController.update.url(publication.id), options);
        } else {
            post(PublicationController.store.url(), options);
        }
    }

    const isJournal = data.type === 'journal';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {publication
                                ? __('Edit Publication')
                                : __('Add Publication')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'The article, where it was published and the research it came from.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label>{__('Publication Type')}</Label>
                        <SegmentedControl<Venue>
                            value={data.type}
                            onChange={(value) => setData('type', value)}
                            options={[
                                {
                                    value: 'journal',
                                    label: __('Journal Article'),
                                },
                                {
                                    value: 'conference',
                                    label: __('Conference Paper'),
                                },
                            ]}
                        />
                        <InputError message={errors.type} />
                    </div>

                    <TextField
                        id="publication-title"
                        label={__('Title')}
                        value={data.title}
                        onChange={(value) => setData('title', value)}
                        error={errors.title}
                        required
                    />

                    <div className="grid gap-6 sm:grid-cols-2">
                        <TextField
                            id="publication-date"
                            label={__('Publication Date')}
                            type="date"
                            value={data.publication_date}
                            onChange={(value) =>
                                setData('publication_date', value)
                            }
                            error={errors.publication_date}
                            required
                        />
                        <div className="grid gap-2">
                            <Label htmlFor="publication-research">
                                {__('Related Research')}
                            </Label>
                            <Select
                                value={data.research_id || NO_RESEARCH}
                                onValueChange={(value) =>
                                    setData(
                                        'research_id',
                                        value === NO_RESEARCH ? '' : value,
                                    )
                                }
                            >
                                <SelectTrigger id="publication-research">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value={NO_RESEARCH}>
                                        {__('None')}
                                    </SelectItem>
                                    {researchProjects.map((research) => (
                                        <SelectItem
                                            key={research.id}
                                            value={research.id}
                                        >
                                            <span className="line-clamp-1">
                                                {research.title}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.research_id} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <TextField
                            id="publication-doi"
                            label="DOI"
                            value={data.doi}
                            onChange={(value) => setData('doi', value)}
                            error={errors.doi}
                            placeholder="10.1000/xyz123"
                        />
                        <TextField
                            id="publication-url"
                            label={__('URL')}
                            type="url"
                            value={data.url}
                            onChange={(value) => setData('url', value)}
                            error={errors.url}
                            placeholder="https://"
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="publication-abstract">
                            {__('Abstract')}
                        </Label>
                        <Textarea
                            id="publication-abstract"
                            rows={4}
                            value={data.abstract}
                            onChange={(e) =>
                                setData('abstract', e.target.value)
                            }
                        />
                        <InputError message={errors.abstract} />
                    </div>

                    <div className="space-y-6 rounded-lg border bg-muted/30 p-4">
                        <p className="text-sm font-semibold text-foreground">
                            {isJournal
                                ? __('Journal Details')
                                : __('Conference Details')}
                        </p>

                        {isJournal ? (
                            <>
                                <TextField
                                    id="publication-journal"
                                    label={__('Journal Name')}
                                    value={data.journal_name}
                                    onChange={(value) =>
                                        setData('journal_name', value)
                                    }
                                    error={errors.journal_name}
                                    required
                                />
                                <div className="grid gap-6 sm:grid-cols-3">
                                    <TextField
                                        id="publication-volume"
                                        label={__('Volume')}
                                        value={data.volume}
                                        onChange={(value) =>
                                            setData('volume', value)
                                        }
                                        error={errors.volume}
                                    />
                                    <TextField
                                        id="publication-issue"
                                        label={__('Issue')}
                                        value={data.issue}
                                        onChange={(value) =>
                                            setData('issue', value)
                                        }
                                        error={errors.issue}
                                    />
                                    <TextField
                                        id="publication-issn"
                                        label="ISSN"
                                        value={data.issn}
                                        onChange={(value) =>
                                            setData('issn', value)
                                        }
                                        error={errors.issn}
                                    />
                                </div>
                            </>
                        ) : (
                            <>
                                <TextField
                                    id="publication-conference"
                                    label={__('Conference Name')}
                                    value={data.conference_name}
                                    onChange={(value) =>
                                        setData('conference_name', value)
                                    }
                                    error={errors.conference_name}
                                    required
                                />
                                <div className="grid gap-6 sm:grid-cols-3">
                                    <TextField
                                        id="publication-location"
                                        label={__('Location')}
                                        value={data.conference_location}
                                        onChange={(value) =>
                                            setData(
                                                'conference_location',
                                                value,
                                            )
                                        }
                                        error={errors.conference_location}
                                    />
                                    <TextField
                                        id="publication-conference-date"
                                        label={__('Conference Date')}
                                        type="date"
                                        value={data.conference_date}
                                        onChange={(value) =>
                                            setData('conference_date', value)
                                        }
                                        error={errors.conference_date}
                                    />
                                    <TextField
                                        id="publication-isbn"
                                        label="ISBN"
                                        value={data.isbn}
                                        onChange={(value) =>
                                            setData('isbn', value)
                                        }
                                        error={errors.isbn}
                                    />
                                </div>
                            </>
                        )}

                        <div className="grid gap-6 sm:grid-cols-2">
                            <TextField
                                id="publication-publisher"
                                label={__('Publisher')}
                                value={data.publisher}
                                onChange={(value) =>
                                    setData('publisher', value)
                                }
                                error={errors.publisher}
                            />
                            <TextField
                                id="publication-pages"
                                label={__('Pages')}
                                value={data.pages}
                                onChange={(value) => setData('pages', value)}
                                error={errors.pages}
                                placeholder="12-24"
                            />
                        </div>

                        <div className="grid gap-6 sm:grid-cols-2">
                            <TextField
                                id="publication-indexing"
                                label={__('Indexing')}
                                value={data.indexing}
                                onChange={(value) => setData('indexing', value)}
                                error={errors.indexing}
                                placeholder={__('e.g. Scopus, SINTA 2')}
                            />
                            {isJournal && (
                                <TextField
                                    id="publication-quartile"
                                    label={__('Quartile')}
                                    value={data.quartile}
                                    onChange={(value) =>
                                        setData('quartile', value)
                                    }
                                    error={errors.quartile}
                                    placeholder="Q1"
                                />
                            )}
                        </div>
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            className="cursor-pointer"
                        >
                            {__('Cancel')}
                        </Button>
                        <Button
                            type="submit"
                            disabled={processing}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {__('Save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
