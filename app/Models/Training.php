<?php

namespace App\Models;

use Database\Factories\TrainingFactory;
use Illuminate\Database\Eloquent\Attributes\Appends;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\Storage;

#[Fillable(['title', 'description', 'provider', 'location', 'start_date', 'end_date', 'hours', 'certificate_file', 'source', 'source_id'])]
#[Appends(['certificate_url'])]
class Training extends Model
{
    /** @use HasFactory<TrainingFactory> */
    use HasFactory, HasUuids;

    /**
     * The employees following this training.
     */
    public function employees(): BelongsToMany
    {
        return $this->belongsToMany(Employee::class, 'employee_training')
            ->withTimestamps();
    }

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
            'hours' => 'integer',
        ];
    }

    /**
     * The public URL of the certificate file, or null when none is uploaded.
     */
    protected function certificateUrl(): Attribute
    {
        return Attribute::get(fn (): ?string => $this->certificate_file ? Storage::disk('public')->url($this->certificate_file) : null);
    }
}
