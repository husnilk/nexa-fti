<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Models\PositionNomenclatureResponsibility;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class PositionNomenclatureResponsibilityController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:organization.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'position_nomenclature_id' => ['required', 'uuid', 'exists:position_nomenclatures,id'],
            'name' => ['required', 'string', 'max:255'],
        ]);

        PositionNomenclatureResponsibility::create($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Duty added.')]);

        return back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, PositionNomenclatureResponsibility $responsibility): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
        ]);

        $responsibility->update($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Duty updated.')]);

        return back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(PositionNomenclatureResponsibility $responsibility): RedirectResponse
    {
        $responsibility->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Duty removed.')]);

        return back();
    }
}
