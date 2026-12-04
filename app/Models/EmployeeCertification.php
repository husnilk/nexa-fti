<?php

namespace App\Models;

use Database\Factories\EmployeeCertificationFactory;
use Illuminate\Database\Eloquent\Attributes\Appends;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\Storage;

#[Fillable(['employee_id', 'name', 'institution', 'certification_number', 'issue_date', 'expiry_date', 'certificate_file', 'source', 'source_id'])]
#[Appends(['certificate_url'])]
class EmployeeCertification extends Model
{
    /** @use HasFactory<EmployeeCertificationFactory> */
    use HasFactory, HasUuids;

    /**
     * Get the employee.
     */
    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'issue_date' => 'date',
            'expiry_date' => 'date',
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
