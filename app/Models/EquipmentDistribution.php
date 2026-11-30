<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class EquipmentDistribution extends Model
{
    use HasFactory, HasUuids;

    /** Every status a distribution can have, in the order the filter lists them. */
    public const STATUSES = ['pending', 'accepted', 'rejected', 'returned', 'lost', 'damaged'];

    /** The statuses in which the equipment is promised to or held by the recipient. */
    public const OPEN_STATUSES = ['pending', 'accepted'];

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'equipment_id',
        'employee_id',
        'room_id',
        'assigned_date',
        'returned_date',
        'status',
        'notes',
        'photo',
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
            'employee_id' => 'string',
            'room_id' => 'string',
            'assigned_date' => 'date',
            'returned_date' => 'date',
        ];
    }

    public function equipment(): BelongsTo
    {
        return $this->belongsTo(Equipment::class);
    }

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    /**
     * Distributions the user receives: handed to them, or to a room they are
     * responsible for.
     *
     * @param  Builder<EquipmentDistribution>  $query
     */
    public function scopeReceivedBy(Builder $query, User $user): void
    {
        $query->where(fn (Builder $query) => $query
            ->where('employee_id', $user->id)
            ->orWhereHas('room', fn (Builder $query) => $query->where('responsible_employee_id', $user->id)));
    }

    /**
     * Whether the user is the recipient, or responsible for the receiving room.
     */
    public function isReceivedBy(User $user): bool
    {
        return $this->employee_id === $user->id
            || ($this->room_id !== null && $this->room?->responsible_employee_id === $user->id);
    }
}
