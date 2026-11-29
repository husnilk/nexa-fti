import type { InertiaFormProps } from '@inertiajs/react';
import { router } from '@inertiajs/react';
import type { FormEvent } from 'react';
import { useState } from 'react';

type RecordManagerOptions<
    TForm extends Record<string, any>,
    TRecord extends { id: string | number },
> = {
    form: InertiaFormProps<TForm>;
    storeUrl: string;
    updateUrl: (id: TRecord['id']) => string;
    destroyUrl: (id: TRecord['id']) => string;
    /** Map a stored record onto the form fields when editing it. */
    toFormData: (record: TRecord) => TForm;
    /** Send as multipart (needed for file uploads); updates are method-spoofed. */
    multipart?: boolean;
};

/**
 * Shared create / edit / delete state for the record lists on the employee
 * profile, so every section behaves identically.
 */
export function useRecordManager<
    TForm extends Record<string, any>,
    TRecord extends { id: string | number },
>({
    form,
    storeUrl,
    updateUrl,
    destroyUrl,
    toFormData,
    multipart = true,
}: RecordManagerOptions<TForm, TRecord>) {
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editing, setEditing] = useState<TRecord | null>(null);
    const [deleting, setDeleting] = useState<TRecord | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    function openCreate(): void {
        setEditing(null);
        form.reset();
        form.clearErrors();
        setIsFormOpen(true);
    }

    function openEdit(record: TRecord): void {
        setEditing(record);
        form.setData(toFormData(record));
        form.clearErrors();
        setIsFormOpen(true);
    }

    function closeForm(): void {
        setIsFormOpen(false);
        setEditing(null);
        form.reset();
        form.clearErrors();
    }

    function submit(event: FormEvent): void {
        event.preventDefault();

        const options = {
            preserveScroll: true,
            preserveState: true,
            onSuccess: closeForm,
        };

        if (!editing) {
            form.transform((data) => data);
            form.post(storeUrl, options);

            return;
        }

        if (!multipart) {
            form.transform((data) => data);
            form.patch(updateUrl(editing.id), options);

            return;
        }

        // PHP cannot read multipart bodies on PATCH, so spoof the method.
        form.transform((data) => ({ ...data, _method: 'patch' }));
        form.post(updateUrl(editing.id), { ...options, forceFormData: true });
    }

    function confirmDelete(): void {
        if (!deleting) {
            return;
        }

        router.delete(destroyUrl(deleting.id), {
            preserveScroll: true,
            preserveState: true,
            onStart: () => setIsDeleting(true),
            onFinish: () => setIsDeleting(false),
            onSuccess: () => setDeleting(null),
        });
    }

    return {
        form,
        isFormOpen,
        isEditing: editing !== null,
        openCreate,
        openEdit,
        closeForm,
        submit,
        deleting,
        isDeleting,
        requestDelete: setDeleting,
        cancelDelete: () => setDeleting(null),
        confirmDelete,
    };
}
