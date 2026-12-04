import { useForm } from '@inertiajs/react';
import { Coffee, Plus } from 'lucide-react';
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
    ConfirmDeleteDialog,
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import { useRecordManager } from '@/pages/employees/components/use-record-manager';
import { formatRupiah } from '@/pages/research/components/academic-utils';
import {
    destroy as itemDestroy,
    store as itemStore,
    update as itemUpdate,
} from '@/routes/meeting-refreshment-items';
import {
    destroy as requestDestroy,
    store as requestStore,
    update as requestUpdate,
} from '@/routes/meeting-refreshment-requests';
import type {
    MeetingEmployee,
    MeetingRefreshmentItem,
    MeetingRefreshmentRequest,
    MeetingRefreshmentStatus,
} from '@/types';
import {
    OptionalEmployeePicker,
    RefreshmentStatusBadge,
    refreshmentStatusLabels,
} from './meeting-utils';
import { EnumSelect } from './participants-section';
import { AddButton, RowMenu, SectionEmptyNote } from './row-menu';

type RequestForm = {
    meeting_id: string;
    request_date: string;
    participant_count: number;
    requested_by: string;
    status: MeetingRefreshmentStatus;
    notes: string;
};

type ItemForm = {
    meeting_refreshment_request_id: string;
    item_name: string;
    quantity: number;
    estimated_cost: string;
    notes: string;
};

/** The sum of a request's estimated item costs. */
function requestTotal(request: MeetingRefreshmentRequest): number {
    return (request.meeting_refreshment_items ?? []).reduce(
        (total, item) => total + Number(item.estimated_cost ?? 0),
        0,
    );
}

/** Food and drink ordered for the meeting, each request with its items. */
export function RefreshmentsSection({
    meetingId,
    requests,
    employees,
    defaultParticipantCount,
    mayManage,
}: {
    meetingId: string;
    requests: MeetingRefreshmentRequest[];
    employees: MeetingEmployee[];
    defaultParticipantCount: number;
    mayManage: boolean;
}) {
    const requestForm = useForm<RequestForm>({
        meeting_id: meetingId,
        request_date: todayString(),
        participant_count: Math.max(defaultParticipantCount, 1),
        requested_by: '',
        status: 'draft',
        notes: '',
    });
    const requestManager = useRecordManager<
        RequestForm,
        MeetingRefreshmentRequest
    >({
        form: requestForm,
        storeUrl: requestStore.url(),
        updateUrl: (id) => requestUpdate.url(String(id)),
        destroyUrl: (id) => requestDestroy.url(String(id)),
        multipart: false,
        toFormData: (request) => ({
            meeting_id: meetingId,
            request_date: dateOf(request.request_date),
            participant_count: request.participant_count,
            requested_by: request.requested_by_id ?? '',
            status: request.status,
            notes: request.notes ?? '',
        }),
    });

    const itemForm = useForm<ItemForm>({
        meeting_refreshment_request_id: '',
        item_name: '',
        quantity: 1,
        estimated_cost: '',
        notes: '',
    });
    const itemManager = useRecordManager<ItemForm, MeetingRefreshmentItem>({
        form: itemForm,
        storeUrl: itemStore.url(),
        updateUrl: (id) => itemUpdate.url(String(id)),
        destroyUrl: (id) => itemDestroy.url(String(id)),
        multipart: false,
        toFormData: (item) => ({
            meeting_refreshment_request_id: item.meeting_refreshment_request_id,
            item_name: item.item_name,
            quantity: item.quantity,
            estimated_cost:
                item.estimated_cost !== null
                    ? String(Number(item.estimated_cost))
                    : '',
            notes: item.notes ?? '',
        }),
    });

    function addItemTo(request: MeetingRefreshmentRequest): void {
        itemManager.openCreate();
        itemForm.setData('meeting_refreshment_request_id', request.id);
    }

    return (
        <>
            <SectionCard
                title={__('Refreshment Requests (:count)', {
                    count: requests.length,
                })}
                icon={<Coffee className="size-4" />}
                flush
                action={
                    mayManage && (
                        <AddButton
                            label={__('New Request')}
                            icon={<Plus className="size-3.5" />}
                            onClick={requestManager.openCreate}
                        />
                    )
                }
            >
                {requests.length === 0 ? (
                    <SectionEmptyNote>
                        {__('No refreshments requested.')}
                    </SectionEmptyNote>
                ) : (
                    <ul className="divide-y">
                        {requests.map((request) => {
                            const items =
                                request.meeting_refreshment_items ?? [];

                            return (
                                <li
                                    key={request.id}
                                    className="space-y-3 px-6 py-4"
                                >
                                    <div className="flex items-start gap-3">
                                        <div className="min-w-0 flex-1 space-y-1">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <p className="text-sm font-semibold text-foreground tabular-nums">
                                                    {formatAttendanceDate(
                                                        request.request_date,
                                                    )}
                                                </p>
                                                <RefreshmentStatusBadge
                                                    status={request.status}
                                                />
                                            </div>
                                            <p className="text-xs text-muted-foreground">
                                                {[
                                                    __(':count people', {
                                                        count: request.participant_count,
                                                    }),
                                                    request.requested_by &&
                                                        __(
                                                            'Requested by :name',
                                                            {
                                                                name: request
                                                                    .requested_by
                                                                    .name,
                                                            },
                                                        ),
                                                    request.approved_by &&
                                                        __(
                                                            'Approved by :name',
                                                            {
                                                                name: request
                                                                    .approved_by
                                                                    .name,
                                                            },
                                                        ),
                                                ]
                                                    .filter(Boolean)
                                                    .join(' · ')}
                                            </p>
                                            {request.notes && (
                                                <p className="text-sm whitespace-pre-line text-foreground">
                                                    {request.notes}
                                                </p>
                                            )}
                                        </div>
                                        <p className="text-sm font-medium text-foreground tabular-nums">
                                            {formatRupiah(
                                                requestTotal(request),
                                            )}
                                        </p>
                                        {mayManage && (
                                            <RowMenu
                                                actions={[
                                                    {
                                                        label: __('Add Item'),
                                                        icon: (
                                                            <Plus className="size-4" />
                                                        ),
                                                        onSelect: () =>
                                                            addItemTo(request),
                                                    },
                                                ]}
                                                onEdit={() =>
                                                    requestManager.openEdit(
                                                        request,
                                                    )
                                                }
                                                onDelete={() =>
                                                    requestManager.requestDelete(
                                                        request,
                                                    )
                                                }
                                            />
                                        )}
                                    </div>

                                    {items.length > 0 ? (
                                        <div className="overflow-hidden rounded-md border">
                                            <table className="w-full text-left text-sm">
                                                <thead className="bg-muted/40 text-xs text-muted-foreground">
                                                    <tr>
                                                        <th className="px-4 py-2 font-medium">
                                                            {__('Item')}
                                                        </th>
                                                        <th className="w-20 px-4 py-2 text-right font-medium">
                                                            {__('Qty')}
                                                        </th>
                                                        <th className="w-36 px-4 py-2 text-right font-medium">
                                                            {__(
                                                                'Estimated Cost',
                                                            )}
                                                        </th>
                                                        {mayManage && (
                                                            <th className="w-12 px-2 py-2">
                                                                <span className="sr-only">
                                                                    {__(
                                                                        'Actions',
                                                                    )}
                                                                </span>
                                                            </th>
                                                        )}
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y">
                                                    {items.map((item) => (
                                                        <tr key={item.id}>
                                                            <td className="px-4 py-2">
                                                                <p className="text-foreground">
                                                                    {
                                                                        item.item_name
                                                                    }
                                                                </p>
                                                                {item.notes && (
                                                                    <p className="text-xs text-muted-foreground">
                                                                        {
                                                                            item.notes
                                                                        }
                                                                    </p>
                                                                )}
                                                            </td>
                                                            <td className="px-4 py-2 text-right font-mono tabular-nums">
                                                                {item.quantity}
                                                            </td>
                                                            <td className="px-4 py-2 text-right tabular-nums">
                                                                {formatRupiah(
                                                                    item.estimated_cost,
                                                                )}
                                                            </td>
                                                            {mayManage && (
                                                                <td className="px-2 py-1 text-right">
                                                                    <RowMenu
                                                                        onEdit={() =>
                                                                            itemManager.openEdit(
                                                                                item,
                                                                            )
                                                                        }
                                                                        onDelete={() =>
                                                                            itemManager.requestDelete(
                                                                                item,
                                                                            )
                                                                        }
                                                                        deleteLabel={__(
                                                                            'Remove',
                                                                        )}
                                                                    />
                                                                </td>
                                                            )}
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        mayManage && (
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    addItemTo(request)
                                                }
                                                className="cursor-pointer gap-1.5"
                                            >
                                                <Plus className="size-3.5" />
                                                {__('Add Item')}
                                            </Button>
                                        )
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                )}
            </SectionCard>

            <RecordFormDialog
                open={requestManager.isFormOpen}
                onClose={requestManager.closeForm}
                title={
                    requestManager.isEditing
                        ? __('Edit Refreshment Request')
                        : __('New Refreshment Request')
                }
                description={__(
                    'How many people to cater for and where the request stands. Approval is recorded when it is marked approved.',
                )}
                processing={requestForm.processing}
                onSubmit={requestManager.submit}
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="refreshment-date"
                        label={__('Request Date')}
                        error={requestForm.errors.request_date}
                    >
                        <Input
                            id="refreshment-date"
                            type="date"
                            value={requestForm.data.request_date}
                            onChange={(e) =>
                                requestForm.setData(
                                    'request_date',
                                    e.target.value,
                                )
                            }
                            required
                        />
                    </FormField>
                    <FormField
                        id="refreshment-count"
                        label={__('Number of People')}
                        error={requestForm.errors.participant_count}
                    >
                        <Input
                            id="refreshment-count"
                            type="number"
                            min={1}
                            value={requestForm.data.participant_count}
                            onChange={(e) =>
                                requestForm.setData(
                                    'participant_count',
                                    Number(e.target.value),
                                )
                            }
                            required
                        />
                    </FormField>
                    <FormField
                        id="refreshment-requester"
                        label={__('Requested By')}
                        error={requestForm.errors.requested_by}
                        optional
                    >
                        <OptionalEmployeePicker
                            id="refreshment-requester"
                            employees={employees}
                            value={requestForm.data.requested_by}
                            onChange={(value) =>
                                requestForm.setData('requested_by', value)
                            }
                        />
                    </FormField>
                    <FormField
                        id="refreshment-status"
                        label={__('Status')}
                        error={requestForm.errors.status}
                    >
                        <EnumSelect
                            id="refreshment-status"
                            value={requestForm.data.status}
                            labels={refreshmentStatusLabels}
                            onChange={(value) =>
                                requestForm.setData('status', value)
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="refreshment-notes"
                    label={__('Notes')}
                    error={requestForm.errors.notes}
                    optional
                >
                    <Textarea
                        id="refreshment-notes"
                        rows={3}
                        value={requestForm.data.notes}
                        onChange={(e) =>
                            requestForm.setData('notes', e.target.value)
                        }
                    />
                </FormField>
            </RecordFormDialog>

            <RecordFormDialog
                open={itemManager.isFormOpen}
                onClose={itemManager.closeForm}
                title={itemManager.isEditing ? __('Edit Item') : __('Add Item')}
                processing={itemForm.processing}
                onSubmit={itemManager.submit}
            >
                <FormField
                    id="item-name"
                    label={__('Item')}
                    error={
                        itemForm.errors.item_name ??
                        itemForm.errors.meeting_refreshment_request_id
                    }
                >
                    <Input
                        id="item-name"
                        value={itemForm.data.item_name}
                        maxLength={255}
                        onChange={(e) =>
                            itemForm.setData('item_name', e.target.value)
                        }
                        placeholder={__('e.g. Lunch box, Coffee')}
                        required
                    />
                </FormField>
                <div className="grid gap-4 sm:grid-cols-2">
                    <FormField
                        id="item-quantity"
                        label={__('Quantity')}
                        error={itemForm.errors.quantity}
                    >
                        <Input
                            id="item-quantity"
                            type="number"
                            min={1}
                            value={itemForm.data.quantity}
                            onChange={(e) =>
                                itemForm.setData(
                                    'quantity',
                                    Number(e.target.value),
                                )
                            }
                            required
                        />
                    </FormField>
                    <FormField
                        id="item-cost"
                        label={__('Estimated Cost (Rp)')}
                        error={itemForm.errors.estimated_cost}
                        optional
                    >
                        <Input
                            id="item-cost"
                            type="number"
                            min={0}
                            step="any"
                            value={itemForm.data.estimated_cost}
                            onChange={(e) =>
                                itemForm.setData(
                                    'estimated_cost',
                                    e.target.value,
                                )
                            }
                        />
                    </FormField>
                </div>
                <FormField
                    id="item-notes"
                    label={__('Notes')}
                    error={itemForm.errors.notes}
                    optional
                >
                    <Textarea
                        id="item-notes"
                        rows={2}
                        value={itemForm.data.notes}
                        onChange={(e) =>
                            itemForm.setData('notes', e.target.value)
                        }
                    />
                </FormField>
            </RecordFormDialog>

            <ConfirmDeleteDialog
                open={requestManager.deleting !== null}
                title={__('Delete Refreshment Request')}
                description={__(
                    'Delete this refreshment request and its items? This cannot be undone.',
                )}
                processing={requestManager.isDeleting}
                onCancel={requestManager.cancelDelete}
                onConfirm={requestManager.confirmDelete}
            />

            <ConfirmDeleteDialog
                open={itemManager.deleting !== null}
                title={__('Remove Item')}
                description={__('Remove ":name" from the request?', {
                    name: itemManager.deleting?.item_name ?? '',
                })}
                processing={itemManager.isDeleting}
                onCancel={itemManager.cancelDelete}
                onConfirm={itemManager.confirmDelete}
            />
        </>
    );
}
