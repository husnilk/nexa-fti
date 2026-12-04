import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import OrganizationPositionController from '@/actions/App/Http/Controllers/Acl/OrganizationPositionController';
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
import { Switch } from '@/components/ui/switch';
import { __ } from '@/lib/i18n';
import type {
    OrganizationOption,
    OrganizationPosition,
    PositionDefaultsOption,
} from '@/types/organization-position';

type OrganizationPositionFormData = {
    organization_id: string;
    position_id: string;
    grade: number;
    job_value: number;
    cg: number;
    is_active: boolean;
};

type MetricField = 'grade' | 'job_value' | 'cg';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    organizationPosition: OrganizationPosition | null;
    organizations: OrganizationOption[];
    positions: PositionDefaultsOption[];
};

/**
 * Create or edit an organization position. Mount with a fresh `key` per open.
 */
export function OrganizationPositionFormModal({
    open,
    onOpenChange,
    organizationPosition,
    organizations,
    positions,
}: Props) {
    const isEdit = organizationPosition !== null;

    const { data, setData, post, patch, processing, errors } =
        useForm<OrganizationPositionFormData>({
            organization_id: organizationPosition?.organization_id ?? '',
            position_id: organizationPosition?.position_id ?? '',
            grade: organizationPosition?.grade ?? 0,
            job_value: organizationPosition?.job_value ?? 0,
            cg: organizationPosition?.cg ?? 0,
            is_active: organizationPosition?.is_active ?? true,
        });

    const metrics: { field: MetricField; label: string }[] = [
        { field: 'grade', label: __('Grade') },
        { field: 'job_value', label: __('Job Value') },
        { field: 'cg', label: 'CG' },
    ];

    const selectedPosition = positions.find(
        (position) => position.id === data.position_id,
    );

    /** Prefill the scoring values from the chosen position's defaults. */
    function selectPosition(positionId: string): void {
        const position = positions.find((option) => option.id === positionId);

        setData({
            ...data,
            position_id: positionId,
            grade: position?.grade ?? 0,
            job_value: position?.job_value ?? 0,
            cg: position?.cg ?? 0,
        });
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
                toast.success(
                    isEdit
                        ? __('Organization position updated successfully.')
                        : __('Organization position created successfully.'),
                );
            },
        };

        if (organizationPosition) {
            patch(
                OrganizationPositionController.update.url(
                    organizationPosition.id,
                ),
                options,
            );
        } else {
            post(OrganizationPositionController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Organization Position')
                                : __('Add Organization Position')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Assign a position to an organization and set the organization-specific grade, job value and CG.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-5 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="organization-position-organization">
                                {__('Organization')}
                            </Label>
                            <Select
                                value={data.organization_id}
                                onValueChange={(value) =>
                                    setData('organization_id', value)
                                }
                            >
                                <SelectTrigger
                                    id="organization-position-organization"
                                    className="w-full"
                                >
                                    <SelectValue
                                        placeholder={__(
                                            'Select an organization',
                                        )}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {organizations.map((organization) => (
                                        <SelectItem
                                            key={organization.id}
                                            value={organization.id}
                                        >
                                            {organization.name}
                                            <span className="text-muted-foreground">
                                                {organization.code}
                                            </span>
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.organization_id} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="organization-position-position">
                                {__('Position')}
                            </Label>
                            <Select
                                value={data.position_id}
                                onValueChange={selectPosition}
                            >
                                <SelectTrigger
                                    id="organization-position-position"
                                    className="w-full"
                                >
                                    <SelectValue
                                        placeholder={__('Select a position')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {positions.map((position) => (
                                        <SelectItem
                                            key={position.id}
                                            value={position.id}
                                        >
                                            {position.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.position_id} />
                        </div>
                    </div>

                    <fieldset className="space-y-3">
                        <legend className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                            {__('Scoring')}
                        </legend>
                        <div className="grid grid-cols-3 gap-4">
                            {metrics.map(({ field, label }) => (
                                <div key={field} className="grid gap-2">
                                    <Label
                                        htmlFor={`organization-position-${field}`}
                                    >
                                        {label}
                                    </Label>
                                    <Input
                                        id={`organization-position-${field}`}
                                        type="number"
                                        min={0}
                                        value={data[field]}
                                        onChange={(e) =>
                                            setData(
                                                field,
                                                Number.parseInt(
                                                    e.target.value,
                                                ) || 0,
                                            )
                                        }
                                        className="font-mono"
                                    />
                                    {selectedPosition && (
                                        <p className="text-xs text-muted-foreground">
                                            {__('Position default: :value', {
                                                value: selectedPosition[field],
                                            })}
                                        </p>
                                    )}
                                    <InputError message={errors[field]} />
                                </div>
                            ))}
                        </div>
                    </fieldset>

                    <label
                        htmlFor="organization-position-active"
                        className="flex cursor-pointer items-center justify-between gap-4 rounded-md border bg-muted/40 px-4 py-3"
                    >
                        <span>
                            <span className="block text-sm font-medium text-foreground">
                                {__('Active')}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {__(
                                    'Keep this enabled while the position is active in the organization.',
                                )}
                            </span>
                        </span>
                        <Switch
                            id="organization-position-active"
                            checked={data.is_active}
                            onCheckedChange={(checked) =>
                                setData('is_active', checked)
                            }
                        />
                    </label>
                    <InputError message={errors.is_active} />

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
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Organization Position')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
