<?php

namespace App\Http\Controllers\Acl;

use App\Http\Controllers\Controller;
use App\Http\Requests\StorePositionNomenclatureRequest;
use App\Http\Requests\UpdatePositionNomenclatureRequest;
use App\Models\NomenclatureClassificationHistory;
use App\Models\PositionNomenclature;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class PositionNomenclatureController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:organization.view|organization.manage')->only(['index', 'show']);
        $this->middleware('permission:organization.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Nomenclatures by grade, highest first, with how many duties and
     * classifications each has and how many staff histories use it, so the page
     * can tell which ones are safe to delete.
     */
    public function index(): Response
    {
        $search = trim((string) request('search', ''));

        return Inertia::render('position-nomenclatures/index', [
            'nomenclatures' => PositionNomenclature::query()
                ->withCount(['responsibilities', 'classifications'])
                ->addSelect(['histories_count' => NomenclatureClassificationHistory::query()
                    ->selectRaw('count(*)')
                    ->join('position_nomenclature_classifications', 'position_nomenclature_classifications.id', '=', 'nomenclature_classification_histories.nomenclature_classification_id')
                    ->whereColumn('position_nomenclature_classifications.position_nomenclature_id', 'position_nomenclatures.id')])
                ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('qualification', 'like', "%{$search}%")))
                ->orderByDesc('grade')
                ->orderBy('name')
                ->get(),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StorePositionNomenclatureRequest $request): RedirectResponse
    {
        PositionNomenclature::create($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Position nomenclature created.')]);

        return back();
    }

    /**
     * A nomenclature with its duties and its classifications, each classification
     * with how many staff histories use it.
     */
    public function show(PositionNomenclature $positionNomenclature): Response
    {
        return Inertia::render('position-nomenclatures/show', [
            'nomenclature' => $positionNomenclature->load([
                'responsibilities' => fn ($query) => $query->orderBy('created_at'),
                'classifications' => fn ($query) => $query->withCount('histories')->orderBy('name'),
            ]),
        ]);
    }

    public function update(UpdatePositionNomenclatureRequest $request, PositionNomenclature $positionNomenclature): RedirectResponse
    {
        $positionNomenclature->update($request->validated());

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Position nomenclature updated.')]);

        return back();
    }

    /**
     * Delete a nomenclature with its duties and classifications, unless staff
     * histories record one of its classifications.
     */
    public function destroy(PositionNomenclature $positionNomenclature): RedirectResponse
    {
        $isUsed = NomenclatureClassificationHistory::query()
            ->whereIn('nomenclature_classification_id', $positionNomenclature->classifications()->select('id'))
            ->exists();

        if ($isUsed) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('This nomenclature is recorded in staff classification histories and cannot be deleted.')]);

            return back();
        }

        $positionNomenclature->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Position nomenclature deleted.')]);

        return redirect()->route('position-nomenclatures.index');
    }
}
