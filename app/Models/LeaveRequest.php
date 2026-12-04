<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LeaveRequest extends Model
{
    use HasFactory, HasUuids;

    public const STATUS_DRAFT = 'draft';

    public const STATUS_PENDING = 'pending';

    public const STATUS_CANCELLED = 'cancelled';

    public const STATUS_APPROVED = 'approved';

    public const STATUS_REJECTED = 'rejected';

    public const STATUS_POSTPONED = 'postponed';

    /** Statuses of a request an approver has made a final decision on. */
    public const PROCESSED_STATUSES = [self::STATUS_APPROVED, self::STATUS_REJECTED, self::STATUS_POSTPONED];

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'employee_id',
        'leave_type_id',
        'start_date',
        'end_date',
        'original_start_date',
        'original_end_date',
        'total_days',
        'reason',
        'attachment',
        'address_leave',
        'contact_leave',
        'level_2_approver_id',
        'status',
        'submitted_at',
        'approved_at',
        'cancelled_at',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'original_start_date' => 'date',
            'original_end_date' => 'date',
            'submitted_at' => 'datetime',
            'approved_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function leaveType(): BelongsTo
    {
        return $this->belongsTo(LeaveType::class);
    }

    public function leaveApprovals(): HasMany
    {
        return $this->hasMany(LeaveApproval::class);
    }

    /** The level 2 approver the employee chose; drafts keep it until they are submitted. */
    public function levelTwoApprover(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'level_2_approver_id');
    }

    /**
     * Whether the employee may still change the request: a draft, or a
     * submitted request no approver has acted on yet.
     */
    public function isEditable(): bool
    {
        if ($this->status === self::STATUS_DRAFT) {
            return true;
        }

        return $this->status === self::STATUS_PENDING
            && $this->leaveApprovals->every(fn (LeaveApproval $approval): bool => $approval->status === 'pending');
    }

    /** Whether the employee may still cancel the request: a draft or one still awaiting approval. */
    /** Whether an approver has made the final decision on this request. */
    public function isProcessed(): bool
    {
        return in_array($this->status, self::PROCESSED_STATUSES, true);
    }

    public function isCancellable(): bool
    {
        return in_array($this->status, [self::STATUS_DRAFT, self::STATUS_PENDING], true);
    }
}
