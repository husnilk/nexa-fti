<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class EquipmentUsage extends Model
{
    use HasFactory, HasUuids;

    /** Every status a loan can have, in the order the filter lists them. */
    public const STATUSES = ['requested', 'approved', 'borrowed', 'rejected', 'returned'];

    /** The statuses in which the equipment is out with the borrower. */
    public const ON_LOAN_STATUSES = ['approved', 'borrowed'];

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'equipment_id',
        'borrower_type',
        'borrower_id',
        'planned_start_date',
        'planned_return_date',
        'actual_start_date',
        'actual_return_date',
        'purpose',
        'status',
        'approved_by',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'equipment_id' => 'string',
            'borrower_id' => 'string',
            'planned_start_date' => 'datetime',
            'planned_return_date' => 'datetime',
            'actual_start_date' => 'datetime',
            'actual_return_date' => 'datetime',
            'approved_by' => 'string',
        ];
    }

    public function equipment(): BelongsTo
    {
        return $this->belongsTo(Equipment::class);
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'approved_by');
    }

    public function borrower(): BelongsTo
    {
        return $this->belongsTo(User::class, 'borrower_id');
    }

    /**
     * Loans whose equipment is out with the borrower.
     *
     * @param  Builder<EquipmentUsage>  $query
     */
    public function scopeOnLoan(Builder $query): void
    {
        $query->whereIn('status', self::ON_LOAN_STATUSES);
    }

    /**
     * Loans still out past the date they were due back.
     *
     * @param  Builder<EquipmentUsage>  $query
     */
    public function scopeOverdue(Builder $query): void
    {
        $query->onLoan()->where('planned_return_date', '<', now());
    }

    public function isOnLoan(): bool
    {
        return in_array($this->status, self::ON_LOAN_STATUSES, true);
    }

    public function equipmentUsageApprovals(): HasMany
    {
        return $this->hasMany(EquipmentUsageApproval::class);
    }
}
