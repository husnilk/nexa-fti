<?php

namespace App\Http\Controllers\Academic;

use App\Http\Controllers\Controller;
use App\Http\Requests\CommunityServiceMemberStoreRequest;
use App\Http\Requests\CommunityServiceMemberUpdateRequest;
use App\Models\CommunityServiceMember;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class CommunityServiceMemberController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:community_service.manage');
    }

    public function store(CommunityServiceMemberStoreRequest $request): RedirectResponse
    {
        CommunityServiceMember::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member added successfully.')]);

        return back();
    }

    /**
     * Change a member's role. Who the member is stays fixed.
     */
    public function update(CommunityServiceMemberUpdateRequest $request, CommunityServiceMember $communityServiceMember): RedirectResponse
    {
        $communityServiceMember->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member updated successfully.')]);

        return back();
    }

    public function destroy(CommunityServiceMember $communityServiceMember): RedirectResponse
    {
        $communityServiceMember->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Member removed successfully.')]);

        return back();
    }
}
