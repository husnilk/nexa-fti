<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Database\Eloquent\Collection;

/**
 * Development shortcuts for signing in as any user: quick login on the login
 * page and quick switch in the sidebar. Both are offered only in local debug mode.
 */
class QuickLogin
{
    public static function isEnabled(): bool
    {
        return app()->isLocal() && (bool) config('app.debug');
    }

    /**
     * Active users offered on the login page, or null outside development.
     *
     * @return Collection<int, User>|null
     */
    public static function loginUsers(): ?Collection
    {
        if (! self::isEnabled()) {
            return null;
        }

        return User::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'email']);
    }

    /**
     * Every user in the system, offered for switching in the sidebar, or null
     * outside development.
     *
     * @return Collection<int, User>|null
     */
    public static function switchUsers(): ?Collection
    {
        if (! self::isEnabled()) {
            return null;
        }

        return User::query()
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'is_active']);
    }
}
