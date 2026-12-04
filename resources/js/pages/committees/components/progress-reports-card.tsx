import { useForm } from '@inertiajs/react';
import { Pencil, Plus, Trash2, TrendingUp } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import {
    destroy as reportDestroy,
    store as reportStore,
    update as reportUpdate,
} from '@/actions/App/Http/Controllers/CommitteeProgressController';
import { SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import {
    dateOf,
    formatAttendanceDate,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import {
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import type { CommitteeProgress } from '@/types';
import { percent, ProgressBar, RowMenu } from './committee-utils';
import { useRecordDelete } from './use-record-delete';

/** File or edit a progress report. Mount with a fresh `key` per open. */
function ReportFormModal({
    open,
    onOpenChange,
    committeeId,
    report,
    lastPercentage,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    committeeId: string;
    report: CommitteeProgress | null;
    lastPercentage: number;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        committee_id: committeeId,
        progress_date: report ? dateOf(report.progress_date) : todayString(),
        progress_percentage: String(
            report ? percent(report.progress_percentage) : lastPercentage,
        ),
        summary: report?.summary ?? '',
        issues: report?.issues ?? '',
        risks: report?.risks ?? '',
        next_plan: report?.next_plan ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (report) {
            patch(reportUpdate.url(report.id), options);
        } else {
            post(reportStore.url(), options);
        }
    }

    const textAreas = [
        ['issues', __('Issues')],
        ['risks', __('Risks')],
        ['next_plan', __('Next Plan')],
    ] as const;

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={
                report ? __('Edit Progress Report') : __('Add Progress Report')
            }
            description={__(
                'Where the committee stands overall, what is in the way and what comes next.',
            )}
            processing={processing}
            onSubmit={handleSubmit}
            className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                    id="report-date"
                    label={__('Date')}
                    error={errors.progress_date}
                >
                    <Input
                        id="report-date"
                        type="date"
                        value={data.progress_date}
                        onChange={(e) =>
                            setData('progress_date', e.target.value)
                        }
                        required
                    />
                </FormField>
                <FormField
                    id="report-percentage"
                    label={__('Overall Progress (%)')}
                    error={errors.progress_percentage}
                >
                    <Input
                        id="report-percentage"
                        type="number"
                        min={0}
                        max={100}
                        value={data.progress_percentage}
                        onChange={(e) =>
                            setData('progress_percentage', e.target.value)
                        }
                        required
                    />
                </FormField>
            </div>
            <FormField
                id="report-summary"
                label={__('Summary')}
                error={errors.summary}
            >
                <Textarea
                    id="report-summary"
                    rows={3}
                    value={data.summary}
                    onChange={(e) => setData('summary', e.target.value)}
                    required
                />
            </FormField>
            {textAreas.map(([field, label]) => (
                <FormField
                    key={field}
                    id={`report-${field}`}
                    label={label}
                    error={errors[field]}
                    optional
                >
                    <Textarea
                        id={`report-${field}`}
                        rows={2}
                        value={data[field]}
                        onChange={(e) => setData(field, e.target.value)}
                    />
                </FormField>
            ))}
        </RecordFormDialog>
    );
}

/** The committee's progress reports, newest first. */
export function ProgressReportsCard({
    committeeId,
    reports,
    mayManage,
}: {
    committeeId: string;
    reports: CommitteeProgress[];
    mayManage: boolean;
}) {
    const [formOpen, setFormOpen] = useState(false);
    const [formKey, setFormKey] = useState(0);
    const [editing, setEditing] = useState<CommitteeProgress | null>(null);
    const { confirm, dialog } = useRecordDelete();

    function openForm(report: CommitteeProgress | null): void {
        setEditing(report);
        setFormKey((key) => key + 1);
        setFormOpen(true);
    }

    return (
        <>
            <SectionCard
                title={__('Progress Reports (:count)', {
                    count: reports.length,
                })}
                icon={<TrendingUp className="size-4" />}
                flush
                action={
                    mayManage && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openForm(null)}
                            className="cursor-pointer gap-1.5"
                        >
                            <Plus className="size-3.5" />
                            {__('Add')}
                        </Button>
                    )
                }
            >
                {reports.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No progress reports yet.')}
                    </p>
                ) : (
                    <ul className="divide-y">
                        {reports.map((report) => (
                            <li key={report.id} className="space-y-2 px-6 py-4">
                                <div className="flex items-center gap-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium text-foreground tabular-nums">
                                            {formatAttendanceDate(
                                                report.progress_date,
                                            )}
                                        </p>
                                        {report.reported_by && (
                                            <p className="text-xs text-muted-foreground">
                                                {__('Reported by :name', {
                                                    name: report.reported_by
                                                        .name,
                                                })}
                                            </p>
                                        )}
                                    </div>
                                    <div className="w-36 shrink-0">
                                        <ProgressBar
                                            value={percent(
                                                report.progress_percentage,
                                            )}
                                        />
                                    </div>
                                    {mayManage && (
                                        <RowMenu
                                            actions={[
                                                {
                                                    label: __('Edit'),
                                                    icon: (
                                                        <Pencil className="size-4" />
                                                    ),
                                                    onSelect: () =>
                                                        openForm(report),
                                                },
                                                {
                                                    label: __('Remove'),
                                                    icon: (
                                                        <Trash2 className="size-4" />
                                                    ),
                                                    destructive: true,
                                                    onSelect: () =>
                                                        confirm({
                                                            url: reportDestroy.url(
                                                                report.id,
                                                            ),
                                                            title: __(
                                                                'Remove Progress Report',
                                                            ),
                                                            description: __(
                                                                'Remove this progress report?',
                                                            ),
                                                        }),
                                                },
                                            ]}
                                        />
                                    )}
                                </div>
                                <p className="text-sm whitespace-pre-line text-foreground">
                                    {report.summary}
                                </p>
                                <dl className="grid gap-2 text-sm sm:grid-cols-3">
                                    {(
                                        [
                                            [__('Issues'), report.issues],
                                            [__('Risks'), report.risks],
                                            [__('Next Plan'), report.next_plan],
                                        ] as const
                                    )
                                        .filter(([, value]) => value)
                                        .map(([label, value]) => (
                                            <div key={label}>
                                                <dt className="text-xs font-medium text-muted-foreground">
                                                    {label}
                                                </dt>
                                                <dd className="whitespace-pre-line text-foreground">
                                                    {value}
                                                </dd>
                                            </div>
                                        ))}
                                </dl>
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>

            <ReportFormModal
                key={formKey}
                open={formOpen}
                onOpenChange={setFormOpen}
                committeeId={committeeId}
                report={editing}
                lastPercentage={percent(reports[0]?.progress_percentage)}
            />

            {dialog}
        </>
    );
}
