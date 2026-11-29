import type { LucideIcon } from 'lucide-react';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { __ } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { storageUrl } from '@/pages/employees/components/employee-utils';

/**
 * A titled card that lists records, with an optional "add" action and an
 * empty state.
 */
export function RecordSection({
    title,
    description,
    icon: Icon,
    addLabel,
    onAdd,
    isEmpty,
    emptyMessage,
    children,
}: {
    title: string;
    description?: string;
    icon: LucideIcon;
    addLabel?: string;
    onAdd?: () => void;
    isEmpty: boolean;
    emptyMessage: string;
    children: ReactNode;
}) {
    return (
        <Card className="gap-0 py-0">
            <CardHeader className="flex flex-row items-center justify-between gap-4 border-b px-5 py-4">
                <div className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-muted-foreground">
                        <Icon className="size-4" />
                    </div>
                    <div className="space-y-0.5">
                        <CardTitle className="text-sm font-semibold">
                            {title}
                        </CardTitle>
                        {description && (
                            <CardDescription className="text-xs">
                                {description}
                            </CardDescription>
                        )}
                    </div>
                </div>
                {onAdd && addLabel && (
                    <Button size="sm" variant="outline" onClick={onAdd}>
                        <Plus className="size-4" />
                        {addLabel}
                    </Button>
                )}
            </CardHeader>
            <CardContent className="px-0">
                {isEmpty ? (
                    <div className="flex flex-col items-center justify-center gap-1 px-5 py-10 text-center">
                        <Icon className="mb-1 size-5 text-muted-foreground/60" />
                        <p className="text-sm text-muted-foreground">
                            {emptyMessage}
                        </p>
                    </div>
                ) : (
                    <ul className="divide-y">{children}</ul>
                )}
            </CardContent>
        </Card>
    );
}

/**
 * One row in a {@link RecordSection}.
 */
export function RecordItem({
    title,
    badge,
    subtitle,
    meta = [],
    note,
    actions,
}: {
    title: ReactNode;
    badge?: ReactNode;
    subtitle?: ReactNode;
    meta?: { label: string; value: ReactNode }[];
    note?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <li className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-foreground">
                        {title}
                    </p>
                    {badge}
                </div>
                {subtitle && (
                    <p className="text-sm text-muted-foreground">{subtitle}</p>
                )}
                {meta.length > 0 && (
                    <dl className="flex flex-wrap gap-x-5 gap-y-1 pt-1 text-xs">
                        {meta.map((item) => (
                            <div key={item.label} className="flex gap-1.5">
                                <dt className="text-muted-foreground">
                                    {item.label}
                                </dt>
                                <dd className="font-medium text-foreground">
                                    {item.value}
                                </dd>
                            </div>
                        ))}
                    </dl>
                )}
                {note && (
                    <p className="pt-1 text-xs text-muted-foreground">{note}</p>
                )}
            </div>
            {actions && (
                <div className="flex shrink-0 items-center gap-1">
                    {actions}
                </div>
            )}
        </li>
    );
}

/**
 * Download / edit / delete buttons for a record row.
 */
export function RecordActions({
    file,
    canManage,
    onEdit,
    onDelete,
}: {
    file?: string | null;
    canManage: boolean;
    onEdit: () => void;
    onDelete: () => void;
}) {
    if (!file && !canManage) {
        return null;
    }

    return (
        <>
            {file && (
                <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 text-muted-foreground"
                    asChild
                >
                    <a
                        href={storageUrl(file)}
                        target="_blank"
                        rel="noreferrer"
                        title={__('Download Document')}
                        aria-label={__('Download Document')}
                    >
                        <Download className="size-4" />
                    </a>
                </Button>
            )}
            {canManage && (
                <>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground"
                        onClick={onEdit}
                        title={__('Edit')}
                        aria-label={__('Edit')}
                    >
                        <Pencil className="size-4" />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="size-8 text-muted-foreground hover:text-destructive"
                        onClick={onDelete}
                        title={__('Delete')}
                        aria-label={__('Delete')}
                    >
                        <Trash2 className="size-4" />
                    </Button>
                </>
            )}
        </>
    );
}

/**
 * The add / edit dialog shell shared by every record form.
 */
export function RecordFormDialog({
    open,
    onClose,
    title,
    description,
    processing,
    onSubmit,
    submitLabel,
    children,
    className,
}: {
    open: boolean;
    onClose: () => void;
    title: string;
    description?: string;
    processing: boolean;
    onSubmit: (event: FormEvent) => void;
    submitLabel?: string;
    children: ReactNode;
    className?: string;
}) {
    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
            <DialogContent className={cn('sm:max-w-lg', className)}>
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    {description && (
                        <DialogDescription>{description}</DialogDescription>
                    )}
                </DialogHeader>
                <form onSubmit={onSubmit} className="grid gap-4">
                    {children}
                    <DialogFooter className="pt-2">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            {__('Cancel')}
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing && <Spinner />}
                            {submitLabel ?? __('Save')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/**
 * A labelled form control with its validation error.
 */
export function FormField({
    id,
    label,
    error,
    optional = false,
    className,
    children,
}: {
    id: string;
    label: string;
    error?: string;
    optional?: boolean;
    className?: string;
    children: ReactNode;
}) {
    return (
        <div className={cn('grid gap-2', className)}>
            <Label htmlFor={id}>
                {label}
                {optional && (
                    <span className="font-normal text-muted-foreground">
                        {' '}
                        ({__('optional')})
                    </span>
                )}
            </Label>
            {children}
            <InputError message={error} />
        </div>
    );
}

/**
 * Confirmation dialog before removing a record.
 */
export function ConfirmDeleteDialog({
    open,
    title,
    description,
    processing = false,
    onCancel,
    onConfirm,
}: {
    open: boolean;
    title: string;
    description: string;
    processing?: boolean;
    onCancel: () => void;
    onConfirm: () => void;
}) {
    return (
        <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onCancel()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button type="button" variant="outline" onClick={onCancel}>
                        {__('Cancel')}
                    </Button>
                    <Button
                        type="button"
                        variant="destructive"
                        disabled={processing}
                        onClick={onConfirm}
                    >
                        {processing && <Spinner />}
                        {__('Delete')}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
