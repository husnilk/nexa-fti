<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Models\PositionNomenclatureClassification;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;

class PositionNomenclatureClassificationController extends Controller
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
            'description' => ['nullable', 'string'],
        ]);

        PositionNomenclatureClassification::create($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Classification added.')]);

        return back();
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, PositionNomenclatureClassification $classification): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
        ]);

        $classification->update($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Classification updated.')]);

        return back();
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(PositionNomenclatureClassification $classification): RedirectResponse
    {
        if ($classification->histories()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This classification is recorded in staff classification histories and cannot be deleted.')]);

            return back();
        }

        $classification->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Classification removed.')]);

        return back();
    }
}
