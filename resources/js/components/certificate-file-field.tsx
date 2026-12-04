import { FileText, Paperclip, X } from 'lucide-react';
import { useRef } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { __ } from '@/lib/i18n';

/**
 * A file upload that shows the file already stored, if any, with a link to open
 * it. Defaults to an optional certificate (PDF or image, up to 2 MB).
 */
export function CertificateFileField({
    id,
    file,
    currentUrl,
    onChange,
    error,
    label = __('Certificate File'),
    accept = 'application/pdf,image/png,image/jpeg',
    hint = __('PDF, JPG or PNG, up to 2 MB.'),
    required = false,
}: {
    id: string;
    file: File | null;
    /** URL of the file already uploaded, if any. */
    currentUrl: string | null;
    onChange: (file: File | null) => void;
    error?: string;
    label?: string;
    /** File types the picker offers; leave empty to allow any. */
    accept?: string;
    hint?: string;
    required?: boolean;
}) {
    const input = useRef<HTMLInputElement>(null);

    function clear(): void {
        onChange(null);

        if (input.current) {
            input.current.value = '';
        }
    }

    return (
        <div className="grid gap-2">
            <Label htmlFor={id}>
                {label}
                {!required && (
                    <>
                        {' '}
                        <span className="font-normal text-muted-foreground">
                            ({__('optional')})
                        </span>
                    </>
                )}
            </Label>
            <input
                ref={input}
                id={id}
                type="file"
                accept={accept || undefined}
                className="sr-only"
                onChange={(e) => onChange(e.target.files?.[0] ?? null)}
            />
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-dashed px-3 py-2.5">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => input.current?.click()}
                    className="cursor-pointer gap-1.5"
                >
                    <Paperclip className="size-3.5" />
                    {file || currentUrl
                        ? __('Replace File')
                        : __('Choose File')}
                </Button>
                <div className="min-w-0 flex-1 text-sm">
                    {file ? (
                        <span className="flex items-center gap-2 text-foreground">
                            <span className="truncate">{file.name}</span>
                            <button
                                type="button"
                                onClick={clear}
                                aria-label={__('Remove')}
                                className="text-muted-foreground hover:text-foreground"
                            >
                                <X className="size-3.5" />
                            </button>
                        </span>
                    ) : currentUrl ? (
                        <a
                            href={currentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-primary hover:underline"
                        >
                            <FileText className="size-3.5" />
                            {__('View current file')}
                        </a>
                    ) : (
                        <span className="text-xs text-muted-foreground">
                            {hint}
                        </span>
                    )}
                </div>
            </div>
            <InputError message={error} />
        </div>
    );
}
