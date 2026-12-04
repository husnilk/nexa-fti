import { useForm } from '@inertiajs/react';
import {
    FileText,
    ListPlus,
    Pencil,
    Plus,
    Receipt,
    Trash2,
    Wallet,
} from 'lucide-react';
import type { FormEvent, ReactNode } from 'react';
import { useState } from 'react';
import {
    destroy as budgetDestroy,
    store as budgetStore,
    update as budgetUpdate,
} from '@/actions/App/Http/Controllers/CommitteeBudgetController';
import {
    destroy as budgetItemDestroy,
    store as budgetItemStore,
    update as budgetItemUpdate,
} from '@/actions/App/Http/Controllers/CommitteeBudgetItemController';
import {
    destroy as expenseDestroy,
    store as expenseStore,
    update as expenseUpdate,
} from '@/actions/App/Http/Controllers/CommitteeExpenseController';
import {
    destroy as expenseItemDestroy,
    store as expenseItemStore,
    update as expenseItemUpdate,
} from '@/actions/App/Http/Controllers/CommitteeExpenseItemController';
import { Metric, SectionCard } from '@/components/management-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { __ } from '@/lib/i18n';
import {
    dateOf,
    formatAttendanceDate,
    todayString,
} from '@/pages/employee-attendances/components/attendance-utils';
import { storageUrl } from '@/pages/employees/components/employee-utils';
import {
    FormField,
    RecordFormDialog,
} from '@/pages/employees/components/record-ui';
import { formatRupiah } from '@/pages/research/components/academic-utils';
import type {
    CommitteeApprovalStatus,
    CommitteeBudget,
    CommitteeBudgetItem,
    CommitteeExpense,
    CommitteeExpenseItem,
} from '@/types';
import {
    ApprovalStatusBadge,
    approvalStatuses,
    approvalStatusLabels,
    RowMenu,
} from './committee-utils';
import { useRecordDelete } from './use-record-delete';

const NO_BUDGET_LINE = 'none';

/** The sum of the line totals of a budget or an expense. */
export function sumTotals(items: { total_amount: string }[] = []): number {
    return items.reduce((sum, item) => sum + Number(item.total_amount), 0);
}

function StatusSelect({
    id,
    value,
    onChange,
}: {
    id: string;
    value: CommitteeApprovalStatus;
    onChange: (value: CommitteeApprovalStatus) => void;
}) {
    return (
        <Select
            value={value}
            onValueChange={(next) => onChange(next as CommitteeApprovalStatus)}
        >
            <SelectTrigger id={id}>
                <SelectValue />
            </SelectTrigger>
            <SelectContent>
                {approvalStatuses.map((status) => (
                    <SelectItem key={status} value={status}>
                        {__(approvalStatusLabels[status])}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

/** Quantity and unit price inputs with the resulting line total. */
function AmountFields({
    idPrefix,
    quantity,
    unitPrice,
    onQuantity,
    onUnitPrice,
    errors,
}: {
    idPrefix: string;
    quantity: string;
    unitPrice: string;
    onQuantity: (value: string) => void;
    onUnitPrice: (value: string) => void;
    errors: { quantity?: string; unit_price?: string };
}) {
    return (
        <div className="grid gap-4 sm:grid-cols-3">
            <FormField
                id={`${idPrefix}-quantity`}
                label={__('Quantity')}
                error={errors.quantity}
            >
                <Input
                    id={`${idPrefix}-quantity`}
                    type="number"
                    min={0.01}
                    step="0.01"
                    value={quantity}
                    onChange={(e) => onQuantity(e.target.value)}
                    required
                />
            </FormField>
            <FormField
                id={`${idPrefix}-price`}
                label={__('Unit Price (Rp)')}
                error={errors.unit_price}
            >
                <Input
                    id={`${idPrefix}-price`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={unitPrice}
                    onChange={(e) => onUnitPrice(e.target.value)}
                    required
                />
            </FormField>
            <div className="grid gap-2">
                <span className="text-sm font-medium">{__('Total')}</span>
                <p className="flex h-9 items-center rounded-md bg-muted/50 px-3 text-sm font-medium tabular-nums">
                    {formatRupiah(Number(quantity) * Number(unitPrice) || 0)}
                </p>
            </div>
        </div>
    );
}

/** Add or edit a budget. Mount with a fresh `key` per open. */
function BudgetFormModal({
    open,
    onOpenChange,
    committeeId,
    budget,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    committeeId: string;
    budget: CommitteeBudget | null;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        committee_id: committeeId,
        budget_number: budget?.budget_number ?? '',
        title: budget?.title ?? '',
        prepared_at: budget ? dateOf(budget.prepared_at) : todayString(),
        status: (budget?.status ?? 'draft') as CommitteeApprovalStatus,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (budget) {
            patch(budgetUpdate.url(budget.id), options);
        } else {
            post(budgetStore.url(), options);
        }
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={budget ? __('Edit Budget') : __('Add Budget')}
            description={__(
                'A budget groups the planned spending lines. Setting it to approved records you as the approver.',
            )}
            processing={processing}
            onSubmit={handleSubmit}
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                    id="budget-number"
                    label={__('Budget Number')}
                    error={errors.budget_number}
                >
                    <Input
                        id="budget-number"
                        value={data.budget_number}
                        maxLength={50}
                        onChange={(e) =>
                            setData('budget_number', e.target.value)
                        }
                        required
                    />
                </FormField>
                <FormField
                    id="budget-date"
                    label={__('Prepared On')}
                    error={errors.prepared_at}
                >
                    <Input
                        id="budget-date"
                        type="date"
                        value={data.prepared_at}
                        onChange={(e) => setData('prepared_at', e.target.value)}
                        required
                    />
                </FormField>
            </div>
            <FormField
                id="budget-title"
                label={__('Title')}
                error={errors.title}
            >
                <Input
                    id="budget-title"
                    value={data.title}
                    maxLength={255}
                    onChange={(e) => setData('title', e.target.value)}
                    required
                />
            </FormField>
            <FormField
                id="budget-status"
                label={__('Status')}
                error={errors.status}
            >
                <StatusSelect
                    id="budget-status"
                    value={data.status}
                    onChange={(value) => setData('status', value)}
                />
            </FormField>
        </RecordFormDialog>
    );
}

/** Add or edit a budget line. Mount with a fresh `key` per open. */
function BudgetItemFormModal({
    open,
    onOpenChange,
    budget,
    item,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    budget: CommitteeBudget;
    item: CommitteeBudgetItem | null;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        committee_budget_id: budget.id,
        category: item?.category ?? '',
        description: item?.description ?? '',
        quantity: item ? String(Number(item.quantity)) : '1',
        unit_price: item ? String(Number(item.unit_price)) : '',
        notes: item?.notes ?? '',
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (item) {
            patch(budgetItemUpdate.url(item.id), options);
        } else {
            post(budgetItemStore.url(), options);
        }
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={item ? __('Edit Budget Line') : __('Add Budget Line')}
            description={__('A planned cost in :budget.', {
                budget: budget.title,
            })}
            processing={processing}
            onSubmit={handleSubmit}
            className="sm:max-w-2xl"
        >
            <div className="grid gap-4 sm:grid-cols-3">
                <FormField
                    id="budget-item-category"
                    label={__('Category')}
                    error={errors.category}
                >
                    <Input
                        id="budget-item-category"
                        value={data.category}
                        maxLength={255}
                        onChange={(e) => setData('category', e.target.value)}
                        placeholder={__('e.g. Consumption')}
                        required
                    />
                </FormField>
                <FormField
                    id="budget-item-description"
                    label={__('Description')}
                    error={errors.description}
                    className="sm:col-span-2"
                >
                    <Input
                        id="budget-item-description"
                        value={data.description}
                        maxLength={255}
                        onChange={(e) => setData('description', e.target.value)}
                        required
                    />
                </FormField>
            </div>
            <AmountFields
                idPrefix="budget-item"
                quantity={data.quantity}
                unitPrice={data.unit_price}
                onQuantity={(value) => setData('quantity', value)}
                onUnitPrice={(value) => setData('unit_price', value)}
                errors={errors}
            />
            <FormField
                id="budget-item-notes"
                label={__('Notes')}
                error={errors.notes}
                optional
            >
                <Textarea
                    id="budget-item-notes"
                    rows={2}
                    value={data.notes}
                    onChange={(e) => setData('notes', e.target.value)}
                />
            </FormField>
        </RecordFormDialog>
    );
}

/** Add or edit an expense claim. Mount with a fresh `key` per open. */
function ExpenseFormModal({
    open,
    onOpenChange,
    committeeId,
    expense,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    committeeId: string;
    expense: CommitteeExpense | null;
}) {
    const { data, setData, post, patch, processing, errors } = useForm({
        committee_id: committeeId,
        expense_number: expense?.expense_number ?? '',
        expense_date: expense ? dateOf(expense.expense_date) : todayString(),
        description: expense?.description ?? '',
        status: (expense?.status ?? 'draft') as CommitteeApprovalStatus,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            onSuccess: () => onOpenChange(false),
        };

        if (expense) {
            patch(expenseUpdate.url(expense.id), options);
        } else {
            post(expenseStore.url(), options);
        }
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={expense ? __('Edit Expense') : __('Add Expense')}
            description={__(
                'An expense claim groups what was actually spent. Setting it to approved records you as the approver.',
            )}
            processing={processing}
            onSubmit={handleSubmit}
        >
            <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                    id="expense-number"
                    label={__('Expense Number')}
                    error={errors.expense_number}
                >
                    <Input
                        id="expense-number"
                        value={data.expense_number}
                        maxLength={50}
                        onChange={(e) =>
                            setData('expense_number', e.target.value)
                        }
                        required
                    />
                </FormField>
                <FormField
                    id="expense-date"
                    label={__('Expense Date')}
                    error={errors.expense_date}
                >
                    <Input
                        id="expense-date"
                        type="date"
                        value={data.expense_date}
                        onChange={(e) =>
                            setData('expense_date', e.target.value)
                        }
                        required
                    />
                </FormField>
            </div>
            <FormField
                id="expense-description"
                label={__('Description')}
                error={errors.description}
                optional
            >
                <Textarea
                    id="expense-description"
                    rows={2}
                    value={data.description}
                    onChange={(e) => setData('description', e.target.value)}
                />
            </FormField>
            <FormField
                id="expense-status"
                label={__('Status')}
                error={errors.status}
            >
                <StatusSelect
                    id="expense-status"
                    value={data.status}
                    onChange={(value) => setData('status', value)}
                />
            </FormField>
        </RecordFormDialog>
    );
}

/**
 * Add or edit an expense item, optionally charged to a budget line and with a
 * receipt scan. Mount with a fresh `key` per open.
 */
function ExpenseItemFormModal({
    open,
    onOpenChange,
    expense,
    item,
    budgetLines,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    expense: CommitteeExpense;
    item: CommitteeExpenseItem | null;
    budgetLines: CommitteeBudgetItem[];
}) {
    const { data, setData, transform, post, processing, errors } = useForm({
        committee_expense_id: expense.id,
        committee_budget_item_id: item?.committee_budget_item_id ?? '',
        description: item?.description ?? '',
        quantity: item ? String(Number(item.quantity)) : '1',
        unit_price: item ? String(Number(item.unit_price)) : '',
        receipt_number: item?.receipt_number ?? '',
        receipt_file: null as File | null,
    });

    function handleSubmit(e: FormEvent): void {
        e.preventDefault();

        const options = {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => onOpenChange(false),
        };

        if (item) {
            // Files can only be sent with POST, so spoof the PUT method.
            transform((form) => ({ ...form, _method: 'put' }));
            post(expenseItemUpdate.url(item.id), options);
        } else {
            transform((form) => form);
            post(expenseItemStore.url(), options);
        }
    }

    return (
        <RecordFormDialog
            open={open}
            onClose={() => onOpenChange(false)}
            title={item ? __('Edit Expense Item') : __('Add Expense Item')}
            description={__('What was bought under :number.', {
                number: expense.expense_number,
            })}
            processing={processing}
            onSubmit={handleSubmit}
            className="max-h-[90vh] overflow-y-auto sm:max-w-2xl"
        >
            <FormField
                id="expense-item-description"
                label={__('Description')}
                error={errors.description}
            >
                <Input
                    id="expense-item-description"
                    value={data.description}
                    maxLength={255}
                    onChange={(e) => setData('description', e.target.value)}
                    required
                />
            </FormField>
            <FormField
                id="expense-item-line"
                label={__('Budget Line')}
                error={errors.committee_budget_item_id}
                optional
            >
                <Select
                    value={data.committee_budget_item_id || NO_BUDGET_LINE}
                    onValueChange={(value) =>
                        setData(
                            'committee_budget_item_id',
                            value === NO_BUDGET_LINE ? '' : value,
                        )
                    }
                >
                    <SelectTrigger id="expense-item-line">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value={NO_BUDGET_LINE}>
                            {__('Not charged to a budget line')}
                        </SelectItem>
                        {budgetLines.map((line) => (
                            <SelectItem key={line.id} value={line.id}>
                                {line.category} · {line.description}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            </FormField>
            <AmountFields
                idPrefix="expense-item"
                quantity={data.quantity}
                unitPrice={data.unit_price}
                onQuantity={(value) => setData('quantity', value)}
                onUnitPrice={(value) => setData('unit_price', value)}
                errors={errors}
            />
            <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                    id="expense-item-receipt-number"
                    label={__('Receipt Number')}
                    error={errors.receipt_number}
                    optional
                >
                    <Input
                        id="expense-item-receipt-number"
                        value={data.receipt_number}
                        maxLength={255}
                        onChange={(e) =>
                            setData('receipt_number', e.target.value)
                        }
                    />
                </FormField>
                <FormField
                    id="expense-item-receipt"
                    label={
                        item?.receipt_file
                            ? __('Replace Receipt')
                            : __('Receipt Scan')
                    }
                    error={errors.receipt_file}
                    optional
                >
                    <Input
                        id="expense-item-receipt"
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={(e) =>
                            setData('receipt_file', e.target.files?.[0] ?? null)
                        }
                    />
                </FormField>
            </div>
        </RecordFormDialog>
    );
}

type ModalState<T, P> = {
    open: boolean;
    key: number;
    record: T | null;
    parent: P | null;
};

function useModalState<T, P = null>() {
    const [state, setState] = useState<ModalState<T, P>>({
        open: false,
        key: 0,
        record: null,
        parent: null,
    });

    return {
        state,
        open: (record: T | null, parent: P | null = null) =>
            setState((current) => ({
                open: true,
                key: current.key + 1,
                record,
                parent,
            })),
        setOpen: (open: boolean) =>
            setState((current) => ({ ...current, open })),
    };
}

/** A line of a budget or an expense in the shared item table. */
function ItemTable({
    rows,
    emptyText,
}: {
    rows: {
        id: string;
        primary: string;
        secondary?: ReactNode;
        quantity: string;
        unitPrice: string;
        total: string;
        menu?: ReactNode;
    }[];
    emptyText: string;
}) {
    if (rows.length === 0) {
        return (
            <p className="px-6 py-4 text-sm text-muted-foreground">
                {emptyText}
            </p>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
                <thead>
                    <tr className="text-xs text-muted-foreground">
                        <th className="px-6 py-2 font-medium">
                            {__('Description')}
                        </th>
                        <th className="w-20 px-3 py-2 text-right font-medium">
                            {__('Qty')}
                        </th>
                        <th className="w-36 px-3 py-2 text-right font-medium">
                            {__('Unit Price')}
                        </th>
                        <th className="w-36 px-3 py-2 text-right font-medium">
                            {__('Total')}
                        </th>
                        <th className="w-12 px-3 py-2" />
                    </tr>
                </thead>
                <tbody className="divide-y">
                    {rows.map((row) => (
                        <tr key={row.id}>
                            <td className="px-6 py-2">
                                <p className="text-foreground">{row.primary}</p>
                                {row.secondary && (
                                    <p className="text-xs text-muted-foreground">
                                        {row.secondary}
                                    </p>
                                )}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                                {Number(row.quantity)}
                            </td>
                            <td className="px-3 py-2 text-right tabular-nums">
                                {formatRupiah(row.unitPrice)}
                            </td>
                            <td className="px-3 py-2 text-right font-medium tabular-nums">
                                {formatRupiah(row.total)}
                            </td>
                            <td className="px-3 py-2 text-right">{row.menu}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** A budget or expense header: number, title, status, who and the total. */
function RecordHeader({
    number,
    title,
    status,
    meta,
    total,
    menu,
}: {
    number: string;
    title: string;
    status: CommitteeApprovalStatus;
    meta: string;
    total: number;
    menu?: ReactNode;
}) {
    return (
        <div className="flex items-start gap-3 bg-muted/20 px-6 py-3">
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-muted-foreground">
                        {number}
                    </span>
                    <p className="font-medium text-foreground">{title}</p>
                    <ApprovalStatusBadge status={status} />
                </div>
                <p className="text-xs text-muted-foreground">{meta}</p>
            </div>
            <p className="shrink-0 pt-0.5 text-sm font-semibold text-foreground tabular-nums">
                {formatRupiah(total)}
            </p>
            {menu}
        </div>
    );
}

/** Budgets and expenses with their lines, and how spending compares. */
export function FinanceSection({
    committeeId,
    budgets,
    expenses,
    mayManage,
}: {
    committeeId: string;
    budgets: CommitteeBudget[];
    expenses: CommitteeExpense[];
    mayManage: boolean;
}) {
    const budgetModal = useModalState<CommitteeBudget>();
    const budgetItemModal = useModalState<
        CommitteeBudgetItem,
        CommitteeBudget
    >();
    const expenseModal = useModalState<CommitteeExpense>();
    const expenseItemModal = useModalState<
        CommitteeExpenseItem,
        CommitteeExpense
    >();
    const { confirm, dialog } = useRecordDelete();

    const budgetLines = budgets.flatMap(
        (budget) => budget.committee_budget_items ?? [],
    );
    const linesById = new Map(budgetLines.map((line) => [line.id, line]));
    const totalBudgeted = budgets.reduce(
        (sum, budget) => sum + sumTotals(budget.committee_budget_items),
        0,
    );
    const totalSpent = expenses.reduce(
        (sum, expense) => sum + sumTotals(expense.committee_expense_items),
        0,
    );

    return (
        <div className="space-y-6">
            <SectionCard
                title={__('Financial Summary')}
                icon={<Wallet className="size-4" />}
                flush
            >
                <div className="grid grid-cols-1 gap-px bg-border sm:grid-cols-3">
                    <Metric
                        label={__('Budgeted')}
                        value={formatRupiah(totalBudgeted)}
                    />
                    <Metric
                        label={__('Spent')}
                        value={formatRupiah(totalSpent)}
                    />
                    <Metric
                        label={__('Remaining')}
                        value={formatRupiah(totalBudgeted - totalSpent)}
                    />
                </div>
            </SectionCard>

            <SectionCard
                title={__('Budgets (:count)', { count: budgets.length })}
                icon={<FileText className="size-4" />}
                flush
                action={
                    mayManage && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => budgetModal.open(null)}
                            className="cursor-pointer gap-1.5"
                        >
                            <Plus className="size-3.5" />
                            {__('Add')}
                        </Button>
                    )
                }
            >
                {budgets.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No budgets drawn up yet.')}
                    </p>
                ) : (
                    <div className="divide-y">
                        {budgets.map((budget) => (
                            <div key={budget.id}>
                                <RecordHeader
                                    number={budget.budget_number}
                                    title={budget.title}
                                    status={budget.status}
                                    total={sumTotals(
                                        budget.committee_budget_items,
                                    )}
                                    meta={[
                                        __('Prepared :date', {
                                            date: formatAttendanceDate(
                                                budget.prepared_at,
                                            ),
                                        }),
                                        budget.prepared_by?.name,
                                        budget.approved_by &&
                                            __('approved by :name', {
                                                name: budget.approved_by.name,
                                            }),
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    menu={
                                        mayManage && (
                                            <RowMenu
                                                actions={[
                                                    {
                                                        label: __('Add Line'),
                                                        icon: (
                                                            <ListPlus className="size-4" />
                                                        ),
                                                        onSelect: () =>
                                                            budgetItemModal.open(
                                                                null,
                                                                budget,
                                                            ),
                                                    },
                                                    {
                                                        label: __('Edit'),
                                                        icon: (
                                                            <Pencil className="size-4" />
                                                        ),
                                                        onSelect: () =>
                                                            budgetModal.open(
                                                                budget,
                                                            ),
                                                    },
                                                    {
                                                        label: __('Delete'),
                                                        icon: (
                                                            <Trash2 className="size-4" />
                                                        ),
                                                        destructive: true,
                                                        onSelect: () =>
                                                            confirm({
                                                                url: budgetDestroy.url(
                                                                    budget.id,
                                                                ),
                                                                title: __(
                                                                    'Delete Budget',
                                                                ),
                                                                description: __(
                                                                    'Delete the budget ":title" and its lines? Expense items charged to them are kept.',
                                                                    {
                                                                        title: budget.title,
                                                                    },
                                                                ),
                                                            }),
                                                    },
                                                ]}
                                            />
                                        )
                                    }
                                />
                                <ItemTable
                                    emptyText={__('No budget lines yet.')}
                                    rows={(
                                        budget.committee_budget_items ?? []
                                    ).map((line) => ({
                                        id: line.id,
                                        primary: line.description,
                                        secondary: [line.category, line.notes]
                                            .filter(Boolean)
                                            .join(' · '),
                                        quantity: line.quantity,
                                        unitPrice: line.unit_price,
                                        total: line.total_amount,
                                        menu: mayManage && (
                                            <RowMenu
                                                className="size-7"
                                                actions={[
                                                    {
                                                        label: __('Edit'),
                                                        icon: (
                                                            <Pencil className="size-4" />
                                                        ),
                                                        onSelect: () =>
                                                            budgetItemModal.open(
                                                                line,
                                                                budget,
                                                            ),
                                                    },
                                                    {
                                                        label: __('Remove'),
                                                        icon: (
                                                            <Trash2 className="size-4" />
                                                        ),
                                                        destructive: true,
                                                        onSelect: () =>
                                                            confirm({
                                                                url: budgetItemDestroy.url(
                                                                    line.id,
                                                                ),
                                                                title: __(
                                                                    'Remove Budget Line',
                                                                ),
                                                                description: __(
                                                                    'Remove ":description" from the budget?',
                                                                    {
                                                                        description:
                                                                            line.description,
                                                                    },
                                                                ),
                                                            }),
                                                    },
                                                ]}
                                            />
                                        ),
                                    }))}
                                />
                            </div>
                        ))}
                    </div>
                )}
            </SectionCard>

            <SectionCard
                title={__('Expenses (:count)', { count: expenses.length })}
                icon={<Receipt className="size-4" />}
                flush
                action={
                    mayManage && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => expenseModal.open(null)}
                            className="cursor-pointer gap-1.5"
                        >
                            <Plus className="size-3.5" />
                            {__('Add')}
                        </Button>
                    )
                }
            >
                {expenses.length === 0 ? (
                    <p className="px-6 py-8 text-center text-sm text-muted-foreground">
                        {__('No expenses recorded yet.')}
                    </p>
                ) : (
                    <div className="divide-y">
                        {expenses.map((expense) => (
                            <div key={expense.id}>
                                <RecordHeader
                                    number={expense.expense_number}
                                    title={
                                        expense.description ||
                                        formatAttendanceDate(
                                            expense.expense_date,
                                        )
                                    }
                                    status={expense.status}
                                    total={sumTotals(
                                        expense.committee_expense_items,
                                    )}
                                    meta={[
                                        formatAttendanceDate(
                                            expense.expense_date,
                                        ),
                                        expense.submitted_by &&
                                            __('submitted by :name', {
                                                name: expense.submitted_by.name,
                                            }),
                                        expense.approved_by &&
                                            __('approved by :name', {
                                                name: expense.approved_by.name,
                                            }),
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                    menu={
                                        mayManage && (
                                            <RowMenu
                                                actions={[
                                                    {
                                                        label: __('Add Item'),
                                                        icon: (
                                                            <ListPlus className="size-4" />
                                                        ),
                                                        onSelect: () =>
                                                            expenseItemModal.open(
                                                                null,
                                                                expense,
                                                            ),
                                                    },
                                                    {
                                                        label: __('Edit'),
                                                        icon: (
                                                            <Pencil className="size-4" />
                                                        ),
                                                        onSelect: () =>
                                                            expenseModal.open(
                                                                expense,
                                                            ),
                                                    },
                                                    {
                                                        label: __('Delete'),
                                                        icon: (
                                                            <Trash2 className="size-4" />
                                                        ),
                                                        destructive: true,
                                                        onSelect: () =>
                                                            confirm({
                                                                url: expenseDestroy.url(
                                                                    expense.id,
                                                                ),
                                                                title: __(
                                                                    'Delete Expense',
                                                                ),
                                                                description: __(
                                                                    'Delete the expense ":number" with its items and receipts? This cannot be undone.',
                                                                    {
                                                                        number: expense.expense_number,
                                                                    },
                                                                ),
                                                            }),
                                                    },
                                                ]}
                                            />
                                        )
                                    }
                                />
                                <ItemTable
                                    emptyText={__('No expense items yet.')}
                                    rows={(
                                        expense.committee_expense_items ?? []
                                    ).map((item) => {
                                        const line =
                                            item.committee_budget_item_id
                                                ? linesById.get(
                                                      item.committee_budget_item_id,
                                                  )
                                                : undefined;

                                        return {
                                            id: item.id,
                                            primary: item.description,
                                            secondary: (
                                                <>
                                                    {line
                                                        ? `${line.category} · ${line.description}`
                                                        : __('No budget line')}
                                                    {item.receipt_number &&
                                                        ` · ${__('Receipt :number', { number: item.receipt_number })}`}
                                                    {item.receipt_file && (
                                                        <>
                                                            {' · '}
                                                            <a
                                                                href={storageUrl(
                                                                    item.receipt_file,
                                                                )}
                                                                target="_blank"
                                                                rel="noreferrer"
                                                                className="text-primary hover:underline"
                                                            >
                                                                {__(
                                                                    'View receipt',
                                                                )}
                                                            </a>
                                                        </>
                                                    )}
                                                </>
                                            ),
                                            quantity: item.quantity,
                                            unitPrice: item.unit_price,
                                            total: item.total_amount,
                                            menu: mayManage && (
                                                <RowMenu
                                                    className="size-7"
                                                    actions={[
                                                        {
                                                            label: __('Edit'),
                                                            icon: (
                                                                <Pencil className="size-4" />
                                                            ),
                                                            onSelect: () =>
                                                                expenseItemModal.open(
                                                                    item,
                                                                    expense,
                                                                ),
                                                        },
                                                        {
                                                            label: __('Remove'),
                                                            icon: (
                                                                <Trash2 className="size-4" />
                                                            ),
                                                            destructive: true,
                                                            onSelect: () =>
                                                                confirm({
                                                                    url: expenseItemDestroy.url(
                                                                        item.id,
                                                                    ),
                                                                    title: __(
                                                                        'Remove Expense Item',
                                                                    ),
                                                                    description:
                                                                        __(
                                                                            'Remove ":description" and its receipt from the expense?',
                                                                            {
                                                                                description:
                                                                                    item.description,
                                                                            },
                                                                        ),
                                                                }),
                                                        },
                                                    ]}
                                                />
                                            ),
                                        };
                                    })}
                                />
                            </div>
                        ))}
                    </div>
                )}
            </SectionCard>

            <BudgetFormModal
                key={`budget-${budgetModal.state.key}`}
                open={budgetModal.state.open}
                onOpenChange={budgetModal.setOpen}
                committeeId={committeeId}
                budget={budgetModal.state.record}
            />
            {budgetItemModal.state.parent && (
                <BudgetItemFormModal
                    key={`budget-item-${budgetItemModal.state.key}`}
                    open={budgetItemModal.state.open}
                    onOpenChange={budgetItemModal.setOpen}
                    budget={budgetItemModal.state.parent}
                    item={budgetItemModal.state.record}
                />
            )}
            <ExpenseFormModal
                key={`expense-${expenseModal.state.key}`}
                open={expenseModal.state.open}
                onOpenChange={expenseModal.setOpen}
                committeeId={committeeId}
                expense={expenseModal.state.record}
            />
            {expenseItemModal.state.parent && (
                <ExpenseItemFormModal
                    key={`expense-item-${expenseItemModal.state.key}`}
                    open={expenseItemModal.state.open}
                    onOpenChange={expenseItemModal.setOpen}
                    expense={expenseItemModal.state.parent}
                    item={expenseItemModal.state.record}
                    budgetLines={budgetLines}
                />
            )}

            {dialog}
        </div>
    );
}
