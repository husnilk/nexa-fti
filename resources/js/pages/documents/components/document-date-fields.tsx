import InputError from '@/components/input-error';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { __ } from '@/lib/i18n';

type DateParts = { doc_date: string; doc_month: string; doc_year: string };

/**
 * The revision date plus the (optional, possibly partial) date written on the
 * document itself, entered as day, month and year.
 */
export function DocumentDateFields({
    idPrefix,
    revisionDate,
    parts,
    onRevisionDateChange,
    onPartChange,
    errors,
}: {
    idPrefix: string;
    revisionDate: string;
    parts: DateParts;
    onRevisionDateChange: (value: string) => void;
    onPartChange: (field: keyof DateParts, value: string) => void;
    errors: Partial<Record<'revision_date' | keyof DateParts, string>>;
}) {
    return (
        <div className="grid gap-6 sm:grid-cols-[1fr_2fr]">
            <div className="grid content-start gap-2">
                <Label htmlFor={`${idPrefix}-revision-date`}>
                    {__('Revision Date')}
                </Label>
                <Input
                    id={`${idPrefix}-revision-date`}
                    type="date"
                    value={revisionDate}
                    onChange={(e) => onRevisionDateChange(e.target.value)}
                    required
                />
                <InputError message={errors.revision_date} />
            </div>
            <fieldset className="grid content-start gap-2">
                <legend className="mb-2 text-sm leading-none font-medium">
                    {__('Document Date')}{' '}
                    <span className="font-normal text-muted-foreground">
                        ({__('optional')})
                    </span>
                </legend>
                <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
                    <Input
                        id={`${idPrefix}-doc-day`}
                        type="number"
                        min={1}
                        max={31}
                        inputMode="numeric"
                        placeholder={__('Day')}
                        aria-label={__('Day')}
                        value={parts.doc_date}
                        onChange={(e) =>
                            onPartChange('doc_date', e.target.value)
                        }
                    />
                    <Input
                        id={`${idPrefix}-doc-month`}
                        type="number"
                        min={1}
                        max={12}
                        inputMode="numeric"
                        placeholder={__('Month')}
                        aria-label={__('Month')}
                        value={parts.doc_month}
                        onChange={(e) =>
                            onPartChange('doc_month', e.target.value)
                        }
                    />
                    <Input
                        id={`${idPrefix}-doc-year`}
                        type="number"
                        min={1900}
                        max={2100}
                        inputMode="numeric"
                        placeholder={__('Year')}
                        aria-label={__('Year')}
                        value={parts.doc_year}
                        onChange={(e) =>
                            onPartChange('doc_year', e.target.value)
                        }
                    />
                </div>
                <InputError
                    message={
                        errors.doc_date ?? errors.doc_month ?? errors.doc_year
                    }
                />
            </fieldset>
        </div>
    );
}
