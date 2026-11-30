import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import CommunityServiceController from '@/actions/App/Http/Controllers/Academic/CommunityServiceController';
import InputError from '@/components/input-error';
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
import {
    dateOf,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import {
    projectStatusLabels,
    projectStatuses,
} from '@/pages/research/components/academic-utils';
import type { CommunityService, CommunityServiceStatus } from '@/types';

/** Add or edit a community service project. Mount with a fresh `key` per open. */
export function CommunityServiceFormModal({
    open,
    onOpenChange,
    project,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    project: CommunityService | null;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        title: project?.title ?? '',
        description: project?.description ?? '',
        start_date: project ? dateOf(project.start_date) : todayString(),
        end_date: project?.end_date ? dateOf(project.end_date) : '',
        funding_source: project?.funding_source ?? '',
        location: project?.location ?? '',
        status: (project?.status ?? 'proposed') as CommunityServiceStatus,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (project) {
            patch(CommunityServiceController.update.url(project.id), options);
        } else {
            post(CommunityServiceController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {project
                                ? __('Edit Community Service')
                                : __('Add Community Service')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'The project, where it takes place and how it is funded.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="service-title">{__('Title')}</Label>
                        <Input
                            id="service-title"
                            value={data.title}
                            maxLength={255}
                            onChange={(e) => setData('title', e.target.value)}
                            required
                        />
                        <InputError message={errors.title} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="service-description">
                            {__('Description')}
                        </Label>
                        <Textarea
                            id="service-description"
                            rows={4}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                        />
                        <InputError message={errors.description} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="service-start">
                                {__('Start Date')}
                            </Label>
                            <Input
                                id="service-start"
                                type="date"
                                value={data.start_date}
                                onChange={(e) =>
                                    setData('start_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.start_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="service-end">
                                {__('End Date')}
                            </Label>
                            <Input
                                id="service-end"
                                type="date"
                                value={data.end_date}
                                min={data.start_date || undefined}
                                onChange={(e) =>
                                    setData('end_date', e.target.value)
                                }
                            />
                            <InputError message={errors.end_date} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="service-status">
                                {__('Status')}
                            </Label>
                            <Select
                                value={data.status}
                                onValueChange={(value) =>
                                    setData(
                                        'status',
                                        value as CommunityServiceStatus,
                                    )
                                }
                            >
                                <SelectTrigger id="service-status">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    {projectStatuses.map((status) => (
                                        <SelectItem key={status} value={status}>
                                            {__(projectStatusLabels[status])}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.status} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="service-funding">
                                {__('Funding Source')}
                            </Label>
                            <Input
                                id="service-funding"
                                value={data.funding_source}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('funding_source', e.target.value)
                                }
                                placeholder={__(
                                    'e.g. LPPM, internal faculty grant',
                                )}
                            />
                            <InputError message={errors.funding_source} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="service-location">
                                {__('Location')}
                            </Label>
                            <Input
                                id="service-location"
                                value={data.location}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('location', e.target.value)
                                }
                                placeholder={__('e.g. Nagari Koto Baru, Solok')}
                                required
                            />
                            <InputError message={errors.location} />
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
