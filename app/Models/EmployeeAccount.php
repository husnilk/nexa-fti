<?php

namespace App\Models;

use Database\Factories\EmployeeAccountFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\Pivot;

/**
 * An employee holding an account, with the employee's id in that account.
 */
#[Fillable(['account_id', 'employee_id', 'employee_account_id'])]
class EmployeeAccount extends Pivot
{
    /** @use HasFactory<EmployeeAccountFactory> */
    use HasFactory, HasUuids;

    protected $table = 'employee_account';

    /**
     * Indicates if the IDs are auto-incrementing.
     *
     * @var bool
     */
    public $incrementing = false;

    /**
     * The SISTER id (id_sdm) of each employee linked to the SISTER account,
     * keyed by employee id: their employee_account_id in that account.
     *
     * @param  iterable<Employee>  $employees
     * @return array<string, string>
     */
    public static function sisterIds(iterable $employees): array
    {
        return self::query()
            ->whereIn('employee_id', collect($employees)->pluck('id'))
            ->whereHas('account', fn ($query) => $query->where('name', Account::SISTER))
            ->whereNotNull('employee_account_id')
            ->where('employee_account_id', '!=', '')
            ->pluck('employee_account_id', 'employee_id')
            ->map(fn (mixed $id): string => trim((string) $id))
            ->all();
    }

    public function account(): BelongsTo
    {
        return $this->belongsTo(Account::class);
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }
}
