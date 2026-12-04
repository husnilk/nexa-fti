<?php

namespace App\Models;

use Database\Factories\EmployeeTransferFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A request (mutasi) to move an employee into the requester's organization.
 * Pending until someone managing the original organization approves or
 * rejects it, or the requester cancels it; approving moves the employee.
 */
class EmployeeTransfer extends Model
{
    /** @use HasFactory<EmployeeTransferFactory> */
    use HasFactory, HasUuids;

    public const STATUS_PENDING = 'pending';

    public const STATUS_APPROVED = 'approved';

    public const STATUS_REJECTED = 'rejected';

    public const STATUS_CANCELLED = 'cancelled';

    /**
     * @var list<string>
     */
    protected $fillable = [
        'employee_id',
        'original_organization_id',
        'destination_organization_id',
        'transfer_date',
        'decree_number',
        'requested_by',
        'requested_at',
        'approved_by',
        'approved_at',
        'rejected_by',
        'rejected_at',
        'rejected_reason',
        'cancelled_at',
    ];

    /**
     * @var list<string>
     */
    protected $appends = ['status'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'transfer_date' => 'date:Y-m-d',
            'requested_at' => 'datetime',
            'approved_at' => 'datetime',
            'rejected_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    /**
     * pending, approved, rejected or cancelled.
     */
    protected function status(): Attribute
    {
        return Attribute::get(fn (): string => match (true) {
            $this->approved_at !== null => self::STATUS_APPROVED,
            $this->rejected_at !== null => self::STATUS_REJECTED,
            $this->cancelled_at !== null => self::STATUS_CANCELLED,
            default => self::STATUS_PENDING,
        });
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }

    /**
     * Requests still waiting for a decision.
     */
    public function scopePending(Builder $query): void
    {
        $query->whereNull('approved_at')->whereNull('rejected_at')->whereNull('cancelled_at');
    }

    /**
     * Approve the request and move the employee to the destination organization.
     */
    public function approve(User $approver): void
    {
        $this->getConnection()->transaction(function () use ($approver) {
            $this->update(['approved_by' => $approver->id, 'approved_at' => now()]);
            $this->employee()->update(['organization_id' => $this->destination_organization_id]);
        });
    }

    public function reject(User $rejecter, string $reason): void
    {
        $this->update([
            'rejected_by' => $rejecter->id,
            'rejected_at' => now(),
            'rejected_reason' => $reason,
        ]);
    }

    /**
     * Withdraw the request; the employee stays where they are.
     */
    public function cancel(): void
    {
        $this->update(['cancelled_at' => now()]);
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function originalOrganization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'original_organization_id');
    }

    public function destinationOrganization(): BelongsTo
    {
        return $this->belongsTo(Organization::class, 'destination_organization_id');
    }

    public function requester(): BelongsTo
    {
        return $this->belongsTo(User::class, 'requested_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function rejecter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rejected_by');
    }
}
