import { useForm } from '@inertiajs/react';
import { ImagePlus, Plus, Save, Trash2, X } from 'lucide-react';
import type { FormEvent, KeyboardEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';
import ItemController from '@/actions/App/Http/Controllers/Inventory/ItemController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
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
import type { Item, ItemCategory } from '@/types';

type ItemFormData = {
    _method?: 'put';
    item_category_id: string;
    name: string;
    code: string;
    unit: string;
    minimal_quantity: string;
    description: string;
    picture: File | null;
    remove_picture: boolean;
    variants: string[];
    clear_variants: boolean;
};

/**
 * Add or edit an inventory item with its picture and variants. Sent as form
 * data so the picture can upload; an edit is a POST spoofed as PUT. Mount
 * with a fresh `key` per open.
 */
export function ItemFormModal({
    open,
    onOpenChange,
    item,
    categories,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    item: Item | null;
    categories: Pick<ItemCategory, 'id' | 'name'>[];
}) {
    const { data, setData, post, transform, processing, errors } =
        useForm<ItemFormData>({
            ...(item ? { _method: 'put' as const } : {}),
            item_category_id: item ? String(item.item_category_id) : '',
            name: item?.name ?? '',
            code: item?.code ?? '',
            unit: item?.unit ?? 'pcs',
            minimal_quantity: String(item?.minimal_quantity ?? 0),
            description: item?.description ?? '',
            picture: null,
            remove_picture: false,
            variants: (item?.variants ?? []).map((variant) => variant.name),
            clear_variants: false,
        });

    const [variantInput, setVariantInput] = useState('');

    const previewUrl = useMemo(
        () => (data.picture ? URL.createObjectURL(data.picture) : null),
        [data.picture],
    );

    useEffect(() => {
        return () => {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
            }
        };
    }, [previewUrl]);

    const shownPicture =
        previewUrl ?? (data.remove_picture ? null : item?.picture_url);

    function addVariant(): void {
        const name = variantInput.trim();

        if (
            name !== '' &&
            !data.variants.some(
                (variant) => variant.toLowerCase() === name.toLowerCase(),
            )
        ) {
            setData('variants', [...data.variants, name]);
        }

        setVariantInput('');
    }

    function handleVariantKey(e: KeyboardEvent<HTMLInputElement>): void {
        if (e.key === 'Enter' || e.key === ',') {
            e.preventDefault();
            addVariant();
        }
    }

    function removeVariant(name: string): void {
        setData(
            'variants',
            data.variants.filter((variant) => variant !== name),
        );
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        // An empty list is dropped from form data, so say explicitly when
        // every variant was removed.
        transform((current) => ({
            ...current,
            clear_variants: current.variants.length === 0,
        }));

        const options = {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (item) {
            post(ItemController.update.url(item.id), options);
        } else {
            post(ItemController.store.url(), options);
        }
    }

    const variantError =
        errors.variants ??
        Object.entries(errors).find(([key]) =>
            key.startsWith('variants.'),
        )?.[1];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {item ? __('Edit Item') : __('Add Item')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'The item, how it is counted and the stock level that should trigger a restock.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="flex items-center gap-4">
                        {shownPicture ? (
                            <img
                                src={shownPicture}
                                alt={data.name || __('Item picture')}
                                className="size-20 shrink-0 rounded-lg border object-cover"
                            />
                        ) : (
                            <span className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-dashed text-muted-foreground">
                                <ImagePlus className="size-6" />
                            </span>
                        )}
                        <div className="min-w-0 flex-1 space-y-2">
                            <Label htmlFor="item-picture">
                                {__('Picture')}
                            </Label>
                            <Input
                                id="item-picture"
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                onChange={(e) => {
                                    setData(
                                        'picture',
                                        e.target.files?.[0] ?? null,
                                    );
                                    setData('remove_picture', false);
                                }}
                            />
                            <div className="flex items-center justify-between gap-2">
                                <p className="text-xs text-muted-foreground">
                                    {__('JPG, PNG, WEBP or GIF, up to 2 MB.')}
                                </p>
                                {item?.picture_url &&
                                    !data.picture &&
                                    !data.remove_picture && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={() =>
                                                setData('remove_picture', true)
                                            }
                                            className="h-7 cursor-pointer gap-1.5 text-destructive hover:text-destructive"
                                        >
                                            <Trash2 className="size-3.5" />
                                            {__('Remove picture')}
                                        </Button>
                                    )}
                            </div>
                            <InputError message={errors.picture} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-2">
                        <div className="grid gap-2">
                            <Label htmlFor="item-name">{__('Item Name')}</Label>
                            <Input
                                id="item-name"
                                value={data.name}
                                maxLength={255}
                                onChange={(e) =>
                                    setData('name', e.target.value)
                                }
                                placeholder={__('e.g. A4 Paper 80gsm')}
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="item-code">{__('Item Code')}</Label>
                            <Input
                                id="item-code"
                                value={data.code}
                                maxLength={50}
                                onChange={(e) =>
                                    setData('code', e.target.value)
                                }
                                placeholder="ITM-001"
                                className="font-mono"
                                required
                            />
                            <InputError message={errors.code} />
                        </div>
                    </div>

                    <div className="grid gap-6 sm:grid-cols-3">
                        <div className="grid gap-2">
                            <Label htmlFor="item-category">
                                {__('Category')}
                            </Label>
                            <Select
                                value={data.item_category_id}
                                onValueChange={(value) =>
                                    setData('item_category_id', value)
                                }
                            >
                                <SelectTrigger id="item-category">
                                    <SelectValue
                                        placeholder={__('Select category')}
                                    />
                                </SelectTrigger>
                                <SelectContent>
                                    {categories.map((category) => (
                                        <SelectItem
                                            key={category.id}
                                            value={String(category.id)}
                                        >
                                            {category.name}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.item_category_id} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="item-unit">{__('Unit')}</Label>
                            <Input
                                id="item-unit"
                                value={data.unit}
                                maxLength={50}
                                onChange={(e) =>
                                    setData('unit', e.target.value)
                                }
                                placeholder={__('e.g. pcs, box, ream')}
                                required
                            />
                            <InputError message={errors.unit} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="item-minimum">
                                {__('Minimum Stock')}
                            </Label>
                            <Input
                                id="item-minimum"
                                type="number"
                                min={0}
                                value={data.minimal_quantity}
                                onChange={(e) =>
                                    setData('minimal_quantity', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.minimal_quantity} />
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="item-variant">{__('Variants')}</Label>
                        <div className="flex gap-2">
                            <Input
                                id="item-variant"
                                value={variantInput}
                                maxLength={100}
                                onChange={(e) =>
                                    setVariantInput(e.target.value)
                                }
                                onKeyDown={handleVariantKey}
                                placeholder={__('e.g. Black, Size L')}
                            />
                            <Button
                                type="button"
                                variant="outline"
                                onClick={addVariant}
                                disabled={variantInput.trim() === ''}
                                className="cursor-pointer gap-1.5"
                            >
                                <Plus className="size-4" />
                                {__('Add')}
                            </Button>
                        </div>
                        {data.variants.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                                {data.variants.map((variant) => (
                                    <Badge
                                        key={variant}
                                        variant="secondary"
                                        className="gap-1 pr-1 font-normal"
                                    >
                                        {variant}
                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeVariant(variant)
                                            }
                                            aria-label={__('Remove :name', {
                                                name: variant,
                                            })}
                                            className="cursor-pointer rounded-sm p-0.5 hover:bg-muted-foreground/20"
                                        >
                                            <X className="size-3" />
                                        </button>
                                    </Badge>
                                ))}
                            </div>
                        ) : (
                            <p className="text-xs text-muted-foreground">
                                {__(
                                    'Optional. Press Enter to add each variant.',
                                )}
                            </p>
                        )}
                        <InputError message={variantError} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="item-description">
                            {__('Description')}
                        </Label>
                        <Textarea
                            id="item-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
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
                                processing || data.item_category_id === ''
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
