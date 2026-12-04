import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import EmploymentContractController from '@/actions/App/Http/Controllers/Acl/EmploymentContractController';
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
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import type { EmploymentContractRow } from '@/types/hr';

/**
 * Add or edit an employment contract. Its numeric code is the primary key, so it is
 * entered by hand. Mount with a fresh `key` per open.
 */
export function EmploymentContractFormModal({
    open,
    onOpenChange,
    contract,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    contract: EmploymentContractRow | null;
}) {
    const isEdit = contract !== null;
    const { data, setData, post, patch, processing, errors } = useForm({
        id: contract ? String(contract.id) : '',
        name: contract?.name ?? '',
        description: contract?.description ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (contract) {
            patch(
                EmploymentContractController.update.url(contract.id),
                options,
            );
        } else {
            post(EmploymentContractController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? __('Edit Employment Contract')
                                : __('Add Employment Contract')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'Contract statuses an employee can hold, such as civil servant or contract staff.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-6 sm:grid-cols-[7rem_1fr]">
                        <div className="grid gap-2">
                            <Label htmlFor="employment-contract-id">
                                {__('Code')}
                            </Label>
                            <Input
                                id="employment-contract-id"
                                type="number"
                                min={1}
                                inputMode="numeric"
                                value={data.id}
                                onChange={(e) => setData('id', e.target.value)}
                                placeholder="1"
                                className="font-mono"
                                autoFocus
                                required
                            />
                            <InputError message={errors.id} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="employment-contract-name">
                                {__('Name')}
                            </Label>
                            <Input
                                id="employment-contract-name"
                                value={data.name}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder={__('e.g. Civil Servant')}
                                maxLength={255}
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="employment-contract-description">
                            {__('Description')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Textarea
                            id="employment-contract-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder={__(
                                'Optional notes about this contract',
                            )}
                        />
                        <InputError message={errors.description} />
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
                            disabled={
                                processing ||
                                data.id.trim() === '' ||
                                data.name.trim() === ''
                            }
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit
                                ? __('Save Changes')
                                : __('Add Employment Contract')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
