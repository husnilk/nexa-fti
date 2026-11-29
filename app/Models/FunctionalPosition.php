<?php

namespace App\Models;

use Database\Factories\FunctionalPositionFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['name', 'code', 'description', 'level', 'grade', 'job_value', 'is_active'])]
class FunctionalPosition extends Model
{
    /** @use HasFactory<FunctionalPositionFactory> */
    use HasFactory, HasUuids;

    protected $attributes = [
        'is_active' => true,
    ];

    /**
     * Get the lecturers currently holding this functional position.
     */
    public function lecturers(): HasMany
    {
        return $this->hasMany(Lecturer::class);
    }

    /**
     * Get the employees' history records that reference this functional position.
     */
    public function histories(): HasMany
    {
        return $this->hasMany(EmployeeFunctionalHistory::class);
    }

    protected function casts(): array
    {
        return [
            'is_active' => 'boolean',
        ];
    }
}
