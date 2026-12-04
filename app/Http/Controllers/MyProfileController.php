<?php

namespace App\Http\Controllers;

use App\Actions\GetEmployeeProfile;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The signed-in employee's own profile, read-only: the same records HR sees on
 * the employee detail page.
 */
class MyProfileController extends Controller
{
    public function __invoke(Request $request, GetEmployeeProfile $profile): Response
    {
        /** @var User $user */
        $user = $request->user();
        $employee = $user->employee;

        return Inertia::render('my-profile', [
            'profile' => $employee ? $profile->handle($employee) : null,
        ]);
    }
}
