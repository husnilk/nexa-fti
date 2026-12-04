import { useForm } from '@inertiajs/react';
import { FilePlus, FileText } from 'lucide-react';
import { SectionCard } from '@/components/management-ui';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import {
    ConfirmDeleteDialog,
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import { useRecordManager } from '@/pages/employees/components/use-record-manager';
import {
    destroy as minuteDestroy,
    store as minuteStore,
    update as minuteUpdate,
} from '@/routes/meeting-minutes';
import type { MeetingEmployee, MeetingMinute } from '@/types';
import {
    formatTimestamp,
    OptionalEmployeePicker,
    ToneBadge,
} from './meeting-utils';
import { AddButton, RowMenu, SectionEmptyNote } from './row-menu';

type MinuteForm = {
    meeting_id: string;
    version: number;
    summary: string;
    decisions: string;
    next_actions: string;
    prepared_by: string;
    approved_by: string;
    is_final: boolean;
};

/** One labelled block of minute text, skipped when empty. */
function MinuteText({ label, text }: { label: string; text: string | null }) {
    if (!text) {
        return null;
    }

    return (
        <div className="space-y-1">
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {label}
            </p>
            <p className="text-sm leading-relaxed whitespace-pre-line text-foreground">
                {text}
            </p>
        </div>
    );
}

/** The meeting's minutes, newest version first. */
export function MinutesSection({
    meetingId,
    minutes,
    employees,
    mayManage,
}: {
    meetingId: string;
    minutes: MeetingMinute[];
    employees: MeetingEmployee[];
    mayManage: boolean;
}) {
    const nextVersion =
        minutes.reduce(
            (highest, minute) => Math.max(highest, minute.version),
            0,
        ) + 1;

    const form = useForm<MinuteForm>({
        meeting_id: meetingId,
        version: nextVersion,
        summary: '',
        decisions: '',
        next_actions: '',
        prepared_by: '',
        approved_by: '',
        is_final: false,
    });
    const manager = useRecordManager<MinuteForm, MeetingMinute>({
        form,
        storeUrl: minuteStore.url(),
        updateUrl: (id) => minuteUpdate.url(String(id)),
        destroyUrl: (id) => minuteDestroy.url(String(id)),
        multipart: false,
        toFormData: (minute) => ({
            meeting_id: meetingId,
            version: minute.version,
            summary: minute.summary,
            decisions: minute.decisions ?? '',
            next_actions: minute.next_actions ?? '',
            prepared_by: minute.prepared_by_id ?? '',
            approved_by: minute.approved_by_id ?? '',
            is_final: minute.is_final,
        }),
    });

    function openCreate(): void {
        manager.openCreate();
        form.setDefaults('version', nextVersion);
        form.setData('version', nextVersion);
    }

    return (
        <>
            <SectionCard
                title={__('Minutes (:count)', { count: minutes.length })}
                icon={<FileText className="size-4" />}
                flush
                action={
                    mayManage && (
                        <AddButton
                            label={__('Add Minutes')}
                            icon={<FilePlus className="size-3.5" />}
                            onClick={openCreate}
                        />
                    )
                }
            >
                {minutes.length === 0 ? (
                    <SectionEmptyNote>
                        {__('No minutes recorded yet.')}
                    </SectionEmptyNote>
                ) : (
                    <ul className="divide-y">
                        {minutes.map((minute) => (
                            <li key={minute.id} className="space-y-4 px-6 py-5">
                                <div className="flex items-start gap-3">
                                    <div className="min-w-0 flex-1 space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <p className="text-sm font-semibold text-foreground">
                                                {__('Version :version', {
                                                    version: minute.version,
                                                })}
                                            </p>
                                            {minute.is_final ? (
                                                <ToneBadge
                                                    tone="success"
                                                    label={__('Final')}
                                                />
                                            ) : (
                                                <ToneBadge
                                                    tone="warning"
                                                    label={__('Draft')}
                                                />
                                            )}
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            {[
                                                minute.prepared_by &&
                                                    __('Prepared by :name', {
                                                        name: minute.prepared_by
                                                            .name,
                                                    }),
                                                minute.approved_by &&
                                                    __(
                                                        'Approved by :name on :date',
                                                        {
                                                            name: minute
                                                                .approved_by
                                                                .name,
                                                            date: formatTimestamp(
                                                                minute.approved_at,
                                                            ),
                                                        },
                                                    ),
                                            ]
                                                .filter(Boolean)
                                                .join(' · ')}
                                        </p>
                                    </div>
                                    {mayManage && (
                                        <RowMenu
                                            onEdit={() =>
                                                manager.openEdit(minute)
                                            }
                                            onDelete={() =>
                                                manager.requestDelete(minute)
                                            }
                                        />
                                    )}
                                </div>
                                <MinuteText
                                    label={__('Summary')}
                                    text={minute.summary}
                                />
                                <div className="grid gap-4 md:grid-cols-2">
                                    <MinuteText
                                        label={__('Decisions')}
                                        text={minute.decisions}
                                    />
                                    <MinuteText
                                        label={__('Next Actions')}
                                        text={minute.next_actions}
                                    />
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <RecordFormDialog
                open={manager.isFormOpen}
                onClose={manager.closeForm}
                title={
                    manager.isEditing ? __('Edit Minutes') : __('Add Minutes')
                }
                description={__(
                    'What was discussed and decided, and who prepared and approved the record.',
                )}
                processing={form.processing}
                onSubmit={manager.submit}
                className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
            >
                <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
                    <FormField
                        id="minute-version"
                        label={__('Version')}
                        error={form.errors.version}
                    >
                        <Input
                            id="minute-version"
                            type="number"
                            min={1}
                            value={form.data.version}
                            onChange={(e) =>
                                form.setData('version', Number(e.target.value))
                            }
                            required
                        />
                    </FormField>
                    <FormField
                        id="minute-prepared-by"
                        label={__('Prepared By')}
                        error={form.errors.prepared_by}
                        optional
                    >
                        <OptionalEmployeePicker
                            id="minute-prepared-by"
                            employees={employees}
                            value={form.data.prepared_by}
                            onChange={(value) =>
                                form.setData('prepared_by', value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="minute-summary"
                    label={__('Summary')}
                    error={form.errors.summary}
                >
                    <Textarea
                        id="minute-summary"
                        rows={4}
                        value={form.data.summary}
                        onChange={(e) =>
                            form.setData('summary', e.target.value)
                        }
                        required
                    />
                </FormField>
                <FormField
                    id="minute-decisions"
                    label={__('Decisions')}
                    error={form.errors.decisions}
                    optional
                >
                    <Textarea
                        id="minute-decisions"
                        rows={3}
                        value={form.data.decisions}
                        onChange={(e) =>
                            form.setData('decisions', e.target.value)
                        }
                    />
                </FormField>
                <FormField
                    id="minute-next-actions"
                    label={__('Next Actions')}
                    error={form.errors.next_actions}
                    optional
                >
                    <Textarea
                        id="minute-next-actions"
                        rows={3}
                        value={form.data.next_actions}
                        onChange={(e) =>
                            form.setData('next_actions', e.target.value)
                        }
                    />
                </FormField>
                <FormField
                    id="minute-approved-by"
                    label={__('Approved By')}
                    error={form.errors.approved_by}
                    optional
                >
                    <OptionalEmployeePicker
                        id="minute-approved-by"
                        employees={employees}
                        value={form.data.approved_by}
                        onChange={(value) => form.setData('approved_by', value)}
                    />
                </FormField>
                <div className="flex items-center justify-between gap-4 rounded-lg border px-4 py-3">
                    <div className="space-y-0.5">
                        <label
                            htmlFor="minute-final"
                            className="text-sm font-medium"
                        >
                            {__('Final Version')}
                        </label>
                        <p className="text-xs text-muted-foreground">
                            {__('No further changes are expected.')}
                        </p>
                    </div>
                    <Switch
                        id="minute-final"
                        checked={form.data.is_final}
                        onCheckedChange={(checked) =>
                            form.setData('is_final', checked)
                        }
                    />
                </div>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={manager.deleting !== null}
                title={__('Delete Minutes')}
                description={__(
                    'Delete version :version of the minutes? This cannot be undone.',
                    { version: manager.deleting?.version ?? '' },
                )}
                processing={manager.isDeleting}
                onCancel={manager.cancelDelete}
                onConfirm={manager.confirmDelete}
            />
        </>
    );
}
