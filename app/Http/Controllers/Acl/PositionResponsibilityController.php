<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePositionResponsibilityRequest;
use App\Http\Requests\UpdatePositionResponsibilityRequest;
use App\Models\PositionResponsibility;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class PositionResponsibilityController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:organization.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StorePositionResponsibilityRequest $request): RedirectResponse
    {
        PositionResponsibility::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Responsibility added.')]);

        return back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdatePositionResponsibilityRequest $request, PositionResponsibility $responsibility): RedirectResponse
    {
        $responsibility->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Responsibility updated.')]);

        return back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(PositionResponsibility $responsibility): RedirectResponse
    {
        $responsibility->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Responsibility deleted.')]);

        return back();
    }
}
