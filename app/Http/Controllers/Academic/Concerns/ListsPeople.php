<?php

namespace App\Http\Controllers\Academic\Concerns;

use App\Models\User;
use Illuminate\Support\Collection;

trait ListsPeople
{
    /**
     * Every user who can be named as a member or author, with the employee
     * number of those who are staff.
     *
     * @return Collection<int, array{id: string, name: string, emp_number: ?string}>
     */
    protected function peopleOptions(): Collection
    {
        return User::query()
            ->with('employee:id,emp_number')
            ->orderBy('name')
            ->get(['id', 'name'])
            ->map(fn (User $user): array => [
                'id' => $user->id,
                'name' => $user->name,
                'emp_number' => $user->employee?->emp_number,
            ]);
    }
}
