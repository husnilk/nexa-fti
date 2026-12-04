<?php

namespace App\Http\Controllers\Inventory\Concerns;

use App\Models\Employee;
use App\Models\Item;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Shared pieces of the procurement and request workflows: who is acting, item
 * line validation, document numbers and the options the pop-up forms need.
 */
trait HandlesInventoryWorkflow
{
    /**
     * The signed-in user's employee id, or null when the account has no employee record.
     */
    protected function actingEmployeeId(Request $request): ?string
    {
        $userId = $request->user()?->getKey();

        return $userId !== null && Employee::query()->whereKey($userId)->exists() ? $userId : null;
    }

    /**
     * Who a record is filed for: the chosen employee when the user may choose,
     * otherwise the signed-in employee.
     *
     * @throws ValidationException when nobody can be determined
     */
    protected function resolveFiler(Request $request, ?string $chosenEmployeeId, string $field, bool $mayChoose = true): string
    {
        if ($mayChoose && $chosenEmployeeId) {
            return $chosenEmployeeId;
        }

        return $this->actingEmployeeId($request) ?? throw ValidationException::withMessages([
            $field => __('Your account is not linked to an employee record. Choose the employee this is for.'),
        ]);
    }

    /**
     * The next document number for the year, e.g. PROC-2026-0007.
     *
     * @param  class-string<Model>  $model
     */
    protected function nextNumber(string $model, string $prefix): string
    {
        $stem = $prefix.'-'.now()->format('Y').'-';

        $last = $model::query()
            ->where('request_number', 'like', $stem.'%')
            ->pluck('request_number')
            ->map(fn (string $number): int => (int) substr($number, strlen($stem)))
            ->max() ?? 0;

        return $stem.str_pad((string) ($last + 1), 4, '0', STR_PAD_LEFT);
    }

    /**
     * Validation for the item lines of a procurement or request.
     *
     * @return array<string, mixed>
     */
    protected function itemRules(bool $withSpecification = false): array
    {
        return [
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.item_id' => ['required', 'string', 'distinct', Rule::exists(Item::class, 'id')],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:100000'],
            ...($withSpecification ? ['items.*.specification' => ['nullable', 'string', 'max:500']] : []),
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function itemMessages(): array
    {
        return [
            'items.required' => __('Add at least one item.'),
            'items.min' => __('Add at least one item.'),
            'items.*.item_id.required' => __('Choose an item for every line.'),
            'items.*.item_id.distinct' => __('Each item can only be listed once.'),
        ];
    }

    /**
     * The validated lines ready to be saved, each keeping a copy of the item's name.
     *
     * @param  list<array{item_id: string, quantity: int, specification?: string|null}>  $items
     * @return list<array<string, mixed>>
     */
    protected function itemLines(array $items, bool $withSpecification = false): array
    {
        $names = Item::query()->whereKey(array_column($items, 'item_id'))->pluck('name', 'id');

        return array_map(fn (array $line): array => [
            'item_id' => $line['item_id'],
            'item_name' => $names[$line['item_id']] ?? null,
            'quantity' => (int) $line['quantity'],
            ...($withSpecification ? ['specification' => $line['specification'] ?? null] : []),
        ], $items);
    }

    /**
     * The items and people the pop-up forms offer.
     *
     * @return array{itemOptions: Collection<int, array{id: string, name: string, code: string, unit: string, stock: int}>, employeeOptions: Collection<int, array{id: string, name: string, emp_number: ?string}>, actingEmployeeId: ?string}
     */
    protected function formOptions(Request $request, bool $includeEmployees = true): array
    {
        return [
            'itemOptions' => Item::query()
                ->withSum('inventories', 'quantity')
                ->orderBy('name')
                ->get()
                ->map(fn (Item $item): array => [
                    'id' => $item->id,
                    'name' => $item->name,
                    'code' => $item->code,
                    'unit' => $item->unit,
                    'stock' => (int) ($item->inventories_sum_quantity ?? 0),
                ]),
            'employeeOptions' => $includeEmployees
                ? Employee::query()
                    ->orderBy('name')
                    ->get(['id', 'name', 'emp_number'])
                    ->map(fn (Employee $employee): array => [
                        'id' => $employee->id,
                        'name' => $employee->name,
                        'emp_number' => $employee->emp_number,
                    ])
                : collect(),
            'actingEmployeeId' => $this->actingEmployeeId($request),
        ];
    }
}
