<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission as SpatiePermission;

class Permission extends SpatiePermission
{
    use HasFactory;
    use HasUuids;

    protected $primaryKey = 'uuid';

    public $incrementing = false;

    protected $fillable = [
        'name',
        'guard_name',
        'category',
        'description',
    ];

    /**
     * Permissions are named "<object>.<ability>"; the object is the category.
     */
    public static function categoryFor(string $name): string
    {
        return Str::before($name, '.');
    }

    protected static function booted(): void
    {
        static::saving(function (Permission $permission): void {
            if (blank($permission->category)) {
                $permission->category = static::categoryFor($permission->name);
            }
        });
    }
}
