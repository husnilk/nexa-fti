<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Spatie\Permission\Models\Role as SpatieRole;

class Role extends SpatieRole
{
    use HasFactory;
    use HasUuids;

    protected $primaryKey = 'uuid';

    public $incrementing = false;

    /**
     * Built-in roles the application relies on; they cannot be deleted or renamed.
     *
     * @var list<string>
     */
    public const PROTECTED = ['super-admin', 'administrator', 'user'];

    /**
     * @var list<string>
     */
    protected $appends = ['is_protected'];

    public function isProtected(): bool
    {
        return in_array($this->getOriginal('name') ?? $this->name, self::PROTECTED, true);
    }

    public function getIsProtectedAttribute(): bool
    {
        return $this->isProtected();
    }
}
