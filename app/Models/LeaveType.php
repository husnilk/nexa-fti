<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LeaveType extends Model
{
    use HasFactory;

    /** Quotas counted in days. */
    public const UNIT_DAYS = 'DAYS';

    /** Quotas counted in months. */
    public const UNIT_MONTHS = 'MONTHS';

    /** @var list<string> */
    public const QUOTA_UNITS = [self::UNIT_DAYS, self::UNIT_MONTHS];

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'name',
        'code',
        'description',
        'default_quota',
        'unit_quota',
        'max_quota',
        'rollover_quota',
        'requires_attachment',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'id' => 'integer',
            'default_quota' => 'integer',
            'max_quota' => 'integer',
            'rollover_quota' => 'integer',
            'requires_attachment' => 'boolean',
        ];
    }

    public function leaveRequests(): HasMany
    {
        return $this->hasMany(LeaveRequest::class);
    }

    public function leaveBalances(): HasMany
    {
        return $this->hasMany(LeaveBalance::class);
    }
}
