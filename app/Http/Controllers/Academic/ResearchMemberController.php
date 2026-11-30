<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Http\Requests\ResearchMemberStoreRequest;
use App\Http\Requests\ResearchMemberUpdateRequest;
use App\Models\ResearchMember;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class ResearchMemberController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:research.manage');
    }

    public function store(ResearchMemberStoreRequest $request): RedirectResponse
    {
        ResearchMember::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member added successfully.')]);

        return back();
    }

    /**
     * Change a member's role. Who the member is stays fixed.
     */
    public function update(ResearchMemberUpdateRequest $request, ResearchMember $researchMember): RedirectResponse
    {
        $researchMember->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member updated successfully.')]);

        return back();
    }

    public function destroy(ResearchMember $researchMember): RedirectResponse
    {
        $researchMember->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member removed successfully.')]);

        return back();
    }
}
