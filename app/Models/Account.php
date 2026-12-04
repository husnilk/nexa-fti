<?php

namespace App\Models;

use Database\Factories\AccountFactory;
use Illuminate\Database\Eloquent\Attributes\Appends;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

/**
 * An account employees can hold in another system, e.g. SSO or a bank.
 */
#[Fillable(['name', 'logo', 'server_url'])]
#[Hidden(['logo'])]
#[Appends(['logo_url'])]
class Account extends Model
{
    /** @use HasFactory<AccountFactory> */
    use HasFactory, HasUuids;

    public const LOGO_DIRECTORY = 'accounts/logos';

    /** The account holding each employee's SISTER id (id_sdm), used to synchronize their data. */
    public const SISTER = 'SISTER';

    protected static function booted(): void
    {
        static::deleted(fn (Account $account) => $account->deleteLogo());
    }

    /**
     * The public URL of the logo, or null when there is none.
     */
    protected function logoUrl(): Attribute
    {
        return Attribute::get(fn (): ?string => $this->logo ? Storage::disk('public')->url($this->logo) : null);
    }

    /**
     * Whether this is the SISTER account, whose downloaded employees have their own page.
     */
    public function isSister(): bool
    {
        return $this->name === self::SISTER;
    }

    public function deleteLogo(): void
    {
        if ($this->logo) {
            Storage::disk('public')->delete($this->logo);
        }
    }

    /**
     * The links to the employees holding this account.
     */
    public function employeeAccounts(): HasMany
    {
        return $this->hasMany(EmployeeAccount::class);
    }

    /**
     * The employees holding this account, with their id in it.
     */
    public function employees(): BelongsToMany
    {
        return $this->belongsToMany(Employee::class, 'employee_account')
            ->using(EmployeeAccount::class)
            ->withPivot(['id', 'employee_account_id'])
            ->withTimestamps();
    }
}
