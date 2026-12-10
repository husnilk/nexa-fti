<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

class RoomUsage extends Model
{
    use HasFactory, HasUuids;

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'room_id',
        'user_id',
        'date',
        'start_time',
        'end_time',
        'purpose',
        'status',
        'approved_by_id',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'date' => 'date:Y-m-d',
        ];
    }

    /**
     * When the booking starts on its date, as "H:i". Stored as "H:i:s" so
     * times compare correctly as strings.
     */
    protected function startTime(): Attribute
    {
        return $this->timeOfDay();
    }

    /** When the booking ends on its date, as "H:i". */
    protected function endTime(): Attribute
    {
        return $this->timeOfDay();
    }

    private function timeOfDay(): Attribute
    {
        return Attribute::make(
            get: fn (?string $value): ?string => $value === null ? null : substr($value, 0, 5),
            set: fn (mixed $value): ?string => $value === null ? null : Carbon::parse($value)->format('H:i:s'),
        );
    }

    /**
     * Whether the user decides on this booking: the room's responsible
     * employee, or anyone with room.approval when the room has none.
     */
    public function isApprovableBy(User $user): bool
    {
        $responsibleId = $this->room?->responsible_employee_id;

        return $responsibleId !== null
            ? $responsibleId === $user->id
            : $user->can('room.approval');
    }

    /**
     * Pending bookings the user decides on: those for rooms they are
     * responsible for and, with room.approval, those for rooms without a
     * responsible employee.
     *
     * @param  Builder<RoomUsage>  $query
     */
    #[Scope]
    protected function awaitingApprovalFrom(Builder $query, User $user): void
    {
        $query->where('status', 'requested')->whereHas('room', fn (Builder $room) => $room->where(fn (Builder $room) => $room
            ->where('responsible_employee_id', $user->id)
            ->when($user->can('room.approval'), fn (Builder $room) => $room->orWhereNull('responsible_employee_id'))));
    }

    public function room(): BelongsTo
    {
        return $this->belongsTo(Room::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function approvedBy(): BelongsTo
    {
        return $this->belongsTo(Employee::class, 'approved_by_id');
    }
}
