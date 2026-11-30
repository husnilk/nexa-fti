<?php

namespace App\Http\Controllers;

use App\Http\Controllers\Academic\Concerns\ListsPeople;
use App\Http\Requests\BookStoreRequest;
use App\Http\Requests\BookUpdateRequest;
use App\Models\Book;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class BookController extends Controller
{
    use ListsPeople;

    public function __construct()
    {
        $this->middleware('permission:book.view')->only(['index', 'show']);
        $this->middleware('permission:book.manage')->except(['index', 'show']);
    }

    /**
     * Authored books, newest first, filtered by search and book type.
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->input('search', ''));
        $type = trim((string) $request->input('type', ''));
        $perPage = $this->perPage($request);

        $books = Book::query()
            ->with('authors:id,name')
            ->when($search !== '', fn ($query) => $query->where(fn ($query) => $query
                ->where('title', 'like', "%{$search}%")
                ->orWhere('publisher', 'like', "%{$search}%")
                ->orWhere('isbn', 'like', "%{$search}%")
                ->orWhereHas('authors', fn ($query) => $query->where('name', 'like', "%{$search}%"))))
            ->when($type !== '', fn ($query) => $query->where('type', $type))
            ->orderByDesc('publication_year')
            ->latest()
            ->paginate($perPage)
            ->withQueryString();

        return Inertia::render('books/index', [
            'books' => $books,
            'summary' => [
                'total' => Book::count(),
                'authors' => DB::table('book_user')->distinct()->count('user_id'),
                'this_year' => Book::query()->where('publication_year', now()->year)->count(),
            ],
            'types' => $this->bookTypes(),
            'people' => $this->peopleOptions(),
            'perPageOptions' => self::PER_PAGE_OPTIONS,
            'filters' => [
                'search' => $search,
                'type' => $type,
                'per_page' => $perPage,
            ],
        ]);
    }

    public function store(BookStoreRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($validated): void {
            Book::create($validated)->authors()->attach($validated['authors']);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Book created successfully.')]);

        return back();
    }

    /**
     * A book with its authors.
     */
    public function show(Book $book): Response
    {
        $book->load('authors:id,name');

        return Inertia::render('books/show', [
            'book' => $book,
            'types' => $this->bookTypes(),
            'people' => $this->peopleOptions(),
        ]);
    }

    public function update(BookUpdateRequest $request, Book $book): RedirectResponse
    {
        $validated = $request->validated();

        DB::transaction(function () use ($book, $validated): void {
            $book->update($validated);
            $book->authors()->sync($validated['authors']);
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Book updated successfully.')]);

        return back();
    }

    public function destroy(Book $book): RedirectResponse
    {
        $book->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Book deleted successfully.')]);

        return to_route('books.index');
    }

    /**
     * The book types already in use, offered as suggestions and filters.
     *
     * @return Collection<int, string>
     */
    private function bookTypes(): Collection
    {
        return Book::query()->distinct()->orderBy('type')->pluck('type');
    }
}
