import { useForm } from '@inertiajs/react';
import { Save } from 'lucide-react';
import type { FormEvent } from 'react';
import EquipmentModelController from '@/actions/App/Http/Controllers/EquipmentModelController';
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
import type { EquipmentCategory, EquipmentModel } from '@/types';

/**
 * Add or edit an equipment model: the make and specification that units
 * share. Mount with a fresh `key` per open.
 */
export function EquipmentModelFormModal({
    open,
    onOpenChange,
    equipmentModel,
    categories,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    equipmentModel: EquipmentModel | null;
    categories: Pick<EquipmentCategory, 'id' | 'name'>[];
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        equipment_category_id: equipmentModel?.equipment_category_id ?? '',
        manufacturer: equipmentModel?.manufacturer ?? '',
        brand: equipmentModel?.brand ?? '',
        model_name: equipmentModel?.model_name ?? '',
        specification: equipmentModel?.specification ?? '',
        default_useful_life: equipmentModel?.default_useful_life
            ? String(equipmentModel.default_useful_life)
            : '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (equipmentModel) {
            patch(
                EquipmentModelController.update.url(equipmentModel.id),
                options,
            );
        } else {
            post(EquipmentModelController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {equipmentModel
                                ? __('Edit Equipment Model')
                                : __('Add Equipment Model')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'The make and specification shared by every unit of this model.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="model-category">{__('Category')}</Label>
                        <Select
                            value={data.equipment_category_id}
                            onValueChange={(value) =>
                                setData('equipment_category_id', value)
                            }
                        >
                            <SelectTrigger id="model-category">
                                <SelectValue
                                    placeholder={__('Select a category')}
                                />
                            </SelectTrigger>
                            <SelectContent>
                                {categories.map((category) => (
                                    <SelectItem
                                        key={category.id}
                                        value={category.id}
                                    >
                                        {category.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <InputError message={errors.equipment_category_id} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="model-name">{__('Model Name')}</Label>
                        <Input
                            id="model-name"
                            value={data.model_name}
                            maxLength={255}
                            onChange={(e) =>
                                setData('model_name', e.target.value)
                            }
                            placeholder={__('e.g. ThinkPad T14 Gen 4')}
                            required
                        />
                        <InputError message={errors.model_name} />
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="model-brand">{__('Brand')}</Label>
                            <Input
                                id="model-brand"
                                value={data.brand}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('brand', e.target.value)
                                }
                            />
                            <InputError message={errors.brand} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="model-manufacturer">
                                {__('Manufacturer')}
                            </Label>
                            <Input
                                id="model-manufacturer"
                                value={data.manufacturer}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('manufacturer', e.target.value)
                                }
                            />
                            <InputError message={errors.manufacturer} />
                        </div>
                    </div>

                    <div className="grid gap-2 sm:max-w-[50%]">
                        <Label htmlFor="model-life">
                            {__('Default Useful Life (years)')}
                        </Label>
                        <Input
                            id="model-life"
                            type="number"
                            min={1}
                            max={100}
                            value={data.default_useful_life}
                            onChange={(e) =>
                                setData('default_useful_life', e.target.value)
                            }
                        />
                        <InputError message={errors.default_useful_life} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="model-specification">
                            {__('Specification')}
                        </Label>
                        <Textarea
                            id="model-specification"
                            rows={4}
                            value={data.specification}
                            onChange={(e) =>
                                setData('specification', e.target.value)
                            }
                            placeholder={__(
                                'Processor, memory, dimensions and other technical details...',
                            )}
                        />
                        <InputError message={errors.specification} />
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
                                processing || data.equipment_category_id === ''
                            }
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
