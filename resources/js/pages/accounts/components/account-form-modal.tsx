import { useForm } from '@inertiajs/react';
import { ImagePlus, Save, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import AccountController from '@/actions/App/Http/Controllers/Hr/AccountController';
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
import { __ } from '@/lib/i18n';
import type { Account } from '@/types/account';
import { AccountLogo } from './account-logo';

/**
 * Add or edit an account: its name, server URL and logo. Mount with a fresh `key` per
 * open.
 */
export function AccountFormModal({
    open,
    onOpenChange,
    account,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    account: Pick<Account, 'id' | 'name' | 'logo_url' | 'server_url'> | null;
}) {
    const isEdit = account !== null;
    const fileInput = useRef<HTMLInputElement>(null);
    const { data, setData, transform, post, processing, errors } = useForm<{
        name: string;
        server_url: string;
        logo: File | null;
        remove_logo: boolean;
    }>({
        name: account?.name ?? '',
        server_url: account?.server_url ?? '',
        logo: null,
        remove_logo: false,
    });

    const logoPreview = useMemo(
        () => (data.logo ? URL.createObjectURL(data.logo) : null),
        [data.logo],
    );

    useEffect(
        () => () => {
            if (logoPreview) {
                URL.revokeObjectURL(logoPreview);
            }
        },
        [logoPreview],
    );

    const shownLogoUrl =
        logoPreview ?? (data.remove_logo ? null : (account?.logo_url ?? null));

    function chooseLogo(file: File | null): void {
        setData((current) => ({ ...current, logo: file, remove_logo: false }));
    }

    function clearLogo(): void {
        setData((current) => ({
            ...current,
            logo: null,
            remove_logo: account?.logo_url != null,
        }));

        if (fileInput.current) {
            fileInput.current.value = '';
        }
    }

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                onOpenChange(false);
                toast.success(
                    isEdit
                        ? __('Account updated successfully.')
                        : __('Account added successfully.'),
                );
            },
        };

        if (account) {
            // Files can only be sent with POST, so spoof the PUT method.
            transform((form) => ({ ...form, _method: 'put' }));
            post(AccountController.update.url(account.id), options);
        } else {
            transform((form) => form);
            post(AccountController.store.url(), options);
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md">
                <form onSubmit={handleSubmit} className="space-y-6">
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit ? __('Edit Account') : __('Add Account')}
                        </DialogTitle>
                        <DialogDescription>
                            {__(
                                'An account employees hold in another system, e.g. SSO or a bank.',
                            )}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="grid gap-2">
                        <Label htmlFor="account-name">{__('Name')}</Label>
                        <Input
                            id="account-name"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            placeholder={__('e.g. SSO Unand')}
                            maxLength={255}
                            autoFocus
                            required
                        />
                        <InputError message={errors.name} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="account-server-url">
                            {__('Server URL')}{' '}
                            <span className="font-normal text-muted-foreground">
                                ({__('optional')})
                            </span>
                        </Label>
                        <Input
                            id="account-server-url"
                            type="url"
                            inputMode="url"
                            value={data.server_url}
                            onChange={(e) =>
                                setData('server_url', e.target.value)
                            }
                            placeholder="https://"
                            maxLength={255}
                        />
                        <InputError message={errors.server_url} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="account-logo">{__('Logo')}</Label>
                        <div className="flex items-center gap-4">
                            <AccountLogo
                                account={{
                                    name: data.name,
                                    logo_url: shownLogoUrl,
                                }}
                                size="lg"
                            />
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                                <input
                                    ref={fileInput}
                                    id="account-logo"
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp"
                                    className="sr-only"
                                    onChange={(e) =>
                                        chooseLogo(e.target.files?.[0] ?? null)
                                    }
                                />
                                <div className="flex flex-wrap gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            fileInput.current?.click()
                                        }
                                        className="cursor-pointer gap-1.5"
                                    >
                                        <ImagePlus className="size-3.5" />
                                        {shownLogoUrl
                                            ? __('Change Logo')
                                            : __('Upload Logo')}
                                    </Button>
                                    {shownLogoUrl && (
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="sm"
                                            onClick={clearLogo}
                                            className="cursor-pointer gap-1.5 text-destructive hover:text-destructive"
                                        >
                                            <X className="size-3.5" />
                                            {__('Remove')}
                                        </Button>
                                    )}
                                </div>
                                <p className="truncate text-xs text-muted-foreground">
                                    {data.logo
                                        ? data.logo.name
                                        : __('PNG, JPG or WebP, up to 1 MB.')}
                                </p>
                            </div>
                        </div>
                        <InputError message={errors.logo} />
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
                            disabled={processing || data.name.trim() === ''}
                            className="cursor-pointer gap-2"
                        >
                            <Save className="size-4" />
                            {isEdit ? __('Save Changes') : __('Add Account')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
