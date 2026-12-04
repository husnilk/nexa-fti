<?php

namespace App\Http\Controllers;

use App\Http\Requests\BuildingStoreRequest;
use App\Http\Requests\BuildingUpdateRequest;
use App\Models\Building;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class BuildingController extends Controller
{
    /**
     * Every building with its room count and total capacity.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('building.view');

        return Inertia::render('buildings/index', [
            'buildings' => Building::query()
                ->withCount('rooms')
                ->withSum('rooms', 'capacity')
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function store(BuildingStoreRequest $request): RedirectResponse
    {
        Building::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Building created successfully.')]);

        return back();
    }

    /**
     * A building with its rooms, floor by floor.
     */
    public function show(Building $building): Response
    {
        Gate::authorize('building.view');

        return Inertia::render('buildings/show', [
            'building' => $building
                ->load(['rooms' => fn ($query) => $query
                    ->with(['asset:id,status', 'responsibleEmployee:id,name'])
                    ->orderBy('floor')
                    ->orderBy('name')])
                ->loadCount('rooms')
                ->loadSum('rooms', 'capacity'),
        ]);
    }

    public function update(BuildingUpdateRequest $request, Building $building): RedirectResponse
    {
        $building->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Building updated successfully.')]);

        return back();
    }

    /**
     * Delete a building with no rooms. Deleting one with rooms would remove them
     * and their bookings too, so it is refused.
     */
    public function destroy(Building $building): RedirectResponse
    {
        Gate::authorize('building.manage');

        if ($building->rooms()->exists()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This building still has rooms and cannot be deleted.')]);

            return back();
        }

        $building->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Building deleted successfully.')]);

        return redirect()->route('buildings.index');
    }
}
