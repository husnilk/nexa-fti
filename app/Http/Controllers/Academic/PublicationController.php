<?php

namespace App\Http\Controllers\Academic;

use App\Exports\PublicationExport;
use App\Http\Controllers\Academic\Concerns\ListsPeople;
use App\Http\Controllers\Controller;
use App\Http\Requests\PublicationStoreRequest;
use App\Http\Requests\PublicationUpdateRequest;
use App\Models\ConferenceProceeding;
use App\Models\JournalPublication;
use App\Models\Publication;
use App\Models\Research;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PublicationController extends Controller
{
    use ListsPeople;

    /**
     * @var list<string>
     */
    public const TYPES = ['journal', 'conference'];

    public function __construct()
    {
        $this->middleware('permission:publication.view')->only(['index', 'show', 'export']);
        $this->middleware('permission:publication.manage')->only(['store', 'update', 'destroy']);
    }

    /**
     * Publications, newest first, filtered by search and type.
     */
    public function index(Request $request): Response
    {
        $search = $request->string('search')->trim()->value();
        $type = in_array($request->input('type'), self::TYPES, true) ? $request->input('type') : '';
        $perPage = $this->perPage($request);

        $publications = $this->filteredPublications($search, $type)
            ->with(['journalPublication', 'conferenceProceeding', 'research:id,title'])
            ->withCount('publicationAuthors')
            ->orderByDesc('publication_date')
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (Publication $publication) => $this->withType($publication));

        return Inertia::render('publications/index', [
            'publications' => $publications,
            'summary' => [
                'total' => Publication::count(),
                'journal' => JournalPublication::count(),
                'conference' => ConferenceProceeding::count(),
                'this_year' => Publication::query()->whereYear('publication_date', now()->year)->count(),
            ],
            'researchProjects' => $this->researchOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'type' => $type,
                'per_page' => $perPage,
            ],
        ]);
    }

    /**
     * Download the publications matching the list filters (search and type)
     * as an Excel sheet.
     */
    public function export(Request $request): BinaryFileResponse
    {
        $search = $request->string('search')->trim()->value();
        $type = in_array($request->input('type'), self::TYPES, true) ? $request->input('type') : '';

        $publications = $this->filteredPublications($search, $type)
            ->orderByDesc('publication_date')
            ->orderBy('title');

        return Excel::download(
            new PublicationExport($publications),
            str(__('Publications').' '.now()->format('Y-m-d'))->slug()->append('.xlsx')->toString(),
        );
    }

    /**
     * Scope the publications query by search term and venue type.
     *
     * @return Builder<Publication>
     */
    private function filteredPublications(string $search, string $type): Builder
    {
        return Publication::query()
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('doi', 'like', "%{$search}%")
                ->orWhereHas('journalPublication', fn (Builder $query) => $query->where('journal_name', 'like', "%{$search}%"))
                ->orWhereHas('conferenceProceeding', fn (Builder $query) => $query->where('conference_name', 'like', "%{$search}%"))))
            ->when($type === 'journal', fn (Builder $query) => $query->has('journalPublication'))
            ->when($type === 'conference', fn (Builder $query) => $query->has('conferenceProceeding'));
    }

    public function store(PublicationStoreRequest $request): RedirectResponse
    {
        DB::transaction(function () use ($request) {
            $validated = $request->validated();

            $publication = Publication::create([
                'title' => $validated['title'],
                'publication_date' => $validated['publication_date'],
                'doi' => $validated['doi'] ?? null,
                'url' => $validated['url'] ?? null,
                'abstract' => $validated['abstract'] ?? null,
                'research_id' => $validated['research_id'] ?? null,
            ]);

            if ($validated['type'] === 'journal') {
                JournalPublication::create([
                    'id' => $publication->id,
                    'journal_name' => $validated['journal_name'],
                    'issn' => $validated['issn'] ?? null,
                    'publisher' => $validated['publisher'] ?? null,
                    'volume' => $validated['volume'] ?? null,
                    'issue' => $validated['issue'] ?? null,
                    'pages' => $validated['pages'] ?? null,
                    'indexing' => $validated['indexing'] ?? null,
                    'quartile' => $validated['quartile'] ?? null,
                ]);
            } elseif ($validated['type'] === 'conference') {
                ConferenceProceeding::create([
                    'id' => $publication->id,
                    'conference_name' => $validated['conference_name'],
                    'conference_location' => $validated['conference_location'] ?? null,
                    'conference_date' => $validated['conference_date'] ?? null,
                    'publisher' => $validated['publisher'] ?? null,
                    'isbn' => $validated['isbn'] ?? null,
                    'pages' => $validated['pages'] ?? null,
                    'indexing' => $validated['indexing'] ?? null,
                ]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Publication created successfully.')]);

        return back();
    }

    /**
     * A publication with its venue details and authors in byline order.
     */
    public function show(Publication $publication): Response
    {
        $publication->load([
            'journalPublication',
            'conferenceProceeding',
            'research:id,title,status',
            'publicationAuthors' => fn ($query) => $query->with('user:id,name')->orderBy('author_order'),
        ]);

        return Inertia::render('publications/show', [
            'publication' => $this->withType($publication),
            'people' => $this->peopleOptions(),
            'researchProjects' => $this->researchOptions(),
        ]);
    }

    public function update(PublicationUpdateRequest $request, Publication $publication): RedirectResponse
    {
        DB::transaction(function () use ($request, $publication) {
            $validated = $request->validated();

            $publication->update([
                'title' => $validated['title'],
                'publication_date' => $validated['publication_date'],
                'doi' => $validated['doi'] ?? null,
                'url' => $validated['url'] ?? null,
                'abstract' => $validated['abstract'] ?? null,
                'research_id' => $validated['research_id'] ?? null,
            ]);

            if ($validated['type'] === 'journal') {
                if ($publication->conferenceProceeding) {
                    $publication->conferenceProceeding()->delete();
                }
                $journalData = [
                    'journal_name' => $validated['journal_name'],
                    'issn' => $validated['issn'] ?? null,
                    'publisher' => $validated['publisher'] ?? null,
                    'volume' => $validated['volume'] ?? null,
                    'issue' => $validated['issue'] ?? null,
                    'pages' => $validated['pages'] ?? null,
                    'indexing' => $validated['indexing'] ?? null,
                    'quartile' => $validated['quartile'] ?? null,
                ];
                if ($publication->journalPublication) {
                    $publication->journalPublication->update($journalData);
                } else {
                    JournalPublication::create(array_merge(['id' => $publication->id], $journalData));
                }
            } elseif ($validated['type'] === 'conference') {
                if ($publication->journalPublication) {
                    $publication->journalPublication()->delete();
                }
                $conferenceData = [
                    'conference_name' => $validated['conference_name'],
                    'conference_location' => $validated['conference_location'] ?? null,
                    'conference_date' => $validated['conference_date'] ?? null,
                    'publisher' => $validated['publisher'] ?? null,
                    'isbn' => $validated['isbn'] ?? null,
                    'pages' => $validated['pages'] ?? null,
                    'indexing' => $validated['indexing'] ?? null,
                ];
                if ($publication->conferenceProceeding) {
                    $publication->conferenceProceeding->update($conferenceData);
                } else {
                    ConferenceProceeding::create(array_merge(['id' => $publication->id], $conferenceData));
                }
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Publication updated successfully.')]);

        return back();
    }

    public function destroy(Publication $publication): RedirectResponse
    {
        $publication->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Publication deleted successfully.')]);

        return to_route('publications.index');
    }

    /**
     * Mark whether the publication appeared in a journal or at a conference.
     */
    private function withType(Publication $publication): Publication
    {
        $publication->setAttribute('type', match (true) {
            $publication->journalPublication !== null => 'journal',
            $publication->conferenceProceeding !== null => 'conference',
            default => 'unknown',
        });

        return $publication;
    }

    /**
     * Research projects a publication can be linked to.
     *
     * @return Collection<int, Research>
     */
    private function researchOptions(): Collection
    {
        return Research::query()->orderBy('title')->get(['id', 'title']);
    }
}
