<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Appends;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

#[Appends(['file_url'])]
class RoomMaintenanceRequestFile extends Model
{
    use HasFactory, HasUuids;

    /**
     * The attributes that are mass assignable.
     *
     * @var array
     */
    protected $fillable = [
        'room_maintenance_request_id',
        'file',
        'description',
    ];

    public function roomMaintenanceRequest(): BelongsTo
    {
        return $this->belongsTo(RoomMaintenanceRequest::class);
    }

    /**
     * Public URL of the uploaded file.
     *
     * @return Attribute<string|null, never>
     */
    protected function fileUrl(): Attribute
    {
        return Attribute::get(fn (): ?string => $this->file ? Storage::disk('public')->url($this->file) : null);
    }
}
