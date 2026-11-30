import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import ResearchController from '@/actions/App/Http/Controllers/Academic/ResearchController';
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
import type { Research, ResearchStatus } from '@/types';
import { projectStatusLabels, projectStatuses } from './academic-utils';

/** Add or edit a research project. Mount with a fresh `key` per open. */
export function ResearchFormModal({
    open,
    onOpenChange,
    research,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    research: Research | null;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        title: research?.title ?? '',
        description: research?.description ?? '',
        start_date: research ? dateOf(research.start_date) : todayString(),
        end_date: research?.end_date ? dateOf(research.end_date) : '',
        funding_source: research?.funding_source ?? '',
        budget: research?.budget != null ? String(Number(research.budget)) : '',
        status: (research?.status ?? 'proposed') as ResearchStatus,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (research) {
            patch(ResearchController.update.url(research.id), options);
        } else {
            post(ResearchController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {research
                                ? __('Edit Research')
                                : __('Add Research')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'The project, its timeline and how it is funded.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="research-title">{__('Title')}</Label>
                        <Input
                            id="research-title"
                            value={data.title}
                            maxLength={255}
                            onChange={(e) => setData('title', e.target.value)}
                            required
                        />
                        <InputError message={errors.title} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="research-description">
                            {__('Description')}
                        </Label>
                        <Textarea
                            id="research-description"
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
                            <Label htmlFor="research-start">
                                {__('Start Date')}
                            </Label>
                            <Input
                                id="research-start"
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
                            <Label htmlFor="research-end">
                                {__('End Date')}
                            </Label>
                            <Input
                                id="research-end"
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
                            <Label htmlFor="research-status">
                                {__('Status')}
                            </Label>
                            <Select
                                value={data.status}
                                onValueChange={(value) =>
                                    setData('status', value as ResearchStatus)
                                }
                            >
                                <SelectTrigger id="research-status">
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
                            <Label htmlFor="research-funding">
                                {__('Funding Source')}
                            </Label>
                            <Input
                                id="research-funding"
                                value={data.funding_source}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('funding_source', e.target.value)
                                }
                                placeholder={__(
                                    'e.g. DRTPM, internal faculty grant',
                                )}
                            />
                            <InputError message={errors.funding_source} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="research-budget">
                                {__('Budget (Rp)')}
                            </Label>
                            <Input
                                id="research-budget"
                                type="number"
                                min={0}
                                step="any"
                                value={data.budget}
                                onChange={(e) =>
                                    setData('budget', e.target.value)
                                }
                            />
                            <InputError message={errors.budget} />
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
