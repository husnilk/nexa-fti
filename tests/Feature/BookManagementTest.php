<?php

use App\Exports\BookExport;
use App\Models\Book;
use App\Models\Permission;
use App\Models\Role;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;
use Maatwebsite\Excel\Excel as ExcelFormat;
use Maatwebsite\Excel\Facades\Excel;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\travelTo;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    Permission::findOrCreate('book.view', 'web');
    Permission::findOrCreate('book.manage', 'web');

    $this->admin = User::factory()->create();
    $this->admin->assignRole(Role::findOrCreate('super-admin', 'web'));

    $this->authorizedUser = User::factory()->create();

    $this->unauthorizedUser = User::factory()->create();
});

test('authorized user can view books list', function () {
    $book = Book::factory()->create([
        'title' => 'Test Laravel Book',
    ]);
    $book->authors()->attach($this->authorizedUser);

    $this->authorizedUser->givePermissionTo('book.view');

    actingAs($this->authorizedUser)
        ->get(route('books.index'))
        ->assertOk();
});

test('unauthorized user cannot view books list', function () {
    actingAs($this->unauthorizedUser)
        ->get(route('books.index'))
        ->assertForbidden();
});

test('authorized user can create a book', function () {
    $author1 = User::factory()->create();
    $author2 = User::factory()->create();

    $this->authorizedUser->givePermissionTo('book.manage');

    actingAs($this->authorizedUser)
        ->from(route('books.index'))
        ->postJson(route('books.store'), [
            'title' => 'Building Awesome Apps',
            'type' => 'Textbook',
            'publisher' => 'O Reilly',
            'publication_year' => 2026,
            'isbn' => '978-1-2345-6789-0',
            'description' => 'A great book about building apps.',
            'authors' => [$author1->id, $author2->id],
        ])
        ->assertRedirect(route('books.index'));

    $this->assertDatabaseHas('books', [
        'title' => 'Building Awesome Apps',
        'type' => 'Textbook',
        'publisher' => 'O Reilly',
        'publication_year' => 2026,
    ]);

    $book = Book::where('title', 'Building Awesome Apps')->first();
    expect($book->authors)->toHaveCount(2);
});

test('unauthorized user cannot create a book', function () {
    actingAs($this->unauthorizedUser)
        ->postJson(route('books.store'), [
            'title' => 'Unauthorized Book',
            'type' => 'Reference Book',
            'authors' => [User::factory()->create()->id],
        ])
        ->assertForbidden();
});

test('authorized user can update a book and sync authors', function () {
    $book = Book::factory()->create([
        'title' => 'Original Title',
    ]);
    $author1 = User::factory()->create();
    $author2 = User::factory()->create();
    $book->authors()->attach($author1);

    $this->authorizedUser->givePermissionTo('book.manage');

    actingAs($this->authorizedUser)
        ->from(route('books.index'))
        ->putJson(route('books.update', $book), [
            'title' => 'Updated Title',
            'type' => 'Monograph',
            'publisher' => 'New Publisher',
            'publication_year' => 2027,
            'authors' => [$author2->id], // syncs to only author 2
        ])
        ->assertRedirect(route('books.index'));

    $this->assertDatabaseHas('books', [
        'id' => $book->id,
        'title' => 'Updated Title',
        'type' => 'Monograph',
    ]);

    $book->refresh();
    expect($book->authors)->toHaveCount(1);
    expect($book->authors->first()->id)->toBe($author2->id);
});

test('unauthorized user cannot update a book', function () {
    $book = Book::factory()->create();

    actingAs($this->unauthorizedUser)
        ->putJson(route('books.update', $book), [
            'title' => 'Hack Book',
            'type' => 'Hack',
            'authors' => [User::factory()->create()->id],
        ])
        ->assertForbidden();
});

test('authorized user can delete a book', function () {
    $book = Book::factory()->create();
    $book->authors()->attach($this->authorizedUser);

    $this->authorizedUser->givePermissionTo('book.manage');

    actingAs($this->authorizedUser)
        ->delete(route('books.destroy', $book))
        ->assertRedirect(route('books.index'));

    $this->assertDatabaseMissing('books', [
        'id' => $book->id,
    ]);
});

test('unauthorized user cannot delete a book', function () {
    $book = Book::factory()->create();

    actingAs($this->unauthorizedUser)
        ->delete(route('books.destroy', $book))
        ->assertForbidden();
});

test('books list can be searched by author name and filtered by type', function () {
    $author = User::factory()->create(['name' => 'Ratna Sari']);
    $textbook = Book::factory()->create(['title' => 'Basis Data', 'type' => 'Textbook']);
    $textbook->authors()->attach($author);
    $monograph = Book::factory()->create(['title' => 'Jaringan Komputer', 'type' => 'Monograph']);
    $monograph->authors()->attach($author);
    Book::factory()->create(['title' => 'Unrelated', 'type' => 'Textbook']);

    $this->authorizedUser->givePermissionTo('book.view');

    actingAs($this->authorizedUser)
        ->get(route('books.index', ['search' => 'ratna', 'type' => 'Textbook']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('books/index')
            ->has('books.data', 1)
            ->where('books.data.0.title', 'Basis Data')
            ->where('summary.total', 3)
            ->where('summary.authors', 1));
});

test('unauthorized user cannot download books as Excel', function () {
    actingAs($this->unauthorizedUser)
        ->get(route('books.export'))
        ->assertForbidden();
});

test('user with book.view only can download all or filtered books as an Excel sheet', function () {
    Excel::fake();
    travelTo('2026-12-02 10:00:00');
    $this->authorizedUser->givePermissionTo('book.view');

    $ratna = User::factory()->create(['name' => 'Ratna Sari']);
    $book1 = Book::factory()->create([
        'title' => 'Algoritma Lanjut',
        'type' => 'Textbook',
        'publication_year' => 2026,
    ]);
    $book1->authors()->attach($ratna);

    $book2 = Book::factory()->create([
        'title' => 'Arsitektur Sistem',
        'type' => 'Monograph',
        'publication_year' => 2024,
    ]);
    $book2->authors()->attach($ratna);

    Book::factory()->create([
        'title' => 'Buku Lain',
        'type' => 'Textbook',
        'publication_year' => 2025,
    ]);

    actingAs($this->authorizedUser)
        ->get(route('books.export'))
        ->assertOk();

    Excel::assertDownloaded(
        'authored-books-2026-12-02.xlsx',
        fn (BookExport $export) => $export->query()->pluck('title')->all() === [
            'Algoritma Lanjut',
            'Buku Lain',
            'Arsitektur Sistem',
        ],
    );

    actingAs($this->authorizedUser)
        ->get(route('books.export', ['search' => 'ratna', 'type' => 'Textbook']))
        ->assertOk();

    Excel::assertDownloaded(
        'authored-books-2026-12-02.xlsx',
        fn (BookExport $export) => $export->query()->pluck('title')->all() === [
            'Algoritma Lanjut',
        ],
    );
});

test('book Excel sheet maps authors, numeric year, and text ISBN', function () {
    $author1 = User::factory()->create(['name' => 'Budi Santoso']);
    $author2 = User::factory()->create(['name' => 'Siti Aminah']);

    $book = Book::factory()->create([
        'title' => 'Pemrograman Web Modern',
        'type' => 'Textbook',
        'publisher' => 'Andalas Press',
        'publication_year' => 2026,
        'isbn' => '9781234567890',
        'description' => 'Panduan lengkap aplikasi web.',
    ]);
    $book->authors()->attach([$author1->id, $author2->id]);

    $raw = Excel::raw(
        new BookExport(Book::query()->orderByDesc('publication_year')),
        ExcelFormat::XLSX,
    );

    $tempFile = tempnam(sys_get_temp_dir(), 'book-export-');
    file_put_contents($tempFile, $raw);

    try {
        $spreadsheet = IOFactory::load($tempFile);
        $sheet = $spreadsheet->getActiveSheet();

        expect($sheet->getTitle())->toBe('Authored Books')
            ->and($sheet->rangeToArray('A1:G1')[0])->toBe([
                'Title',
                'Authors',
                'Type',
                'Publisher',
                'Publication Year',
                'ISBN',
                'Description',
            ])
            ->and($sheet->rangeToArray('A2:G2', null, true, false)[0])->toBe([
                'Pemrograman Web Modern',
                'Budi Santoso; Siti Aminah',
                'Textbook',
                'Andalas Press',
                2026,
                '9781234567890',
                'Panduan lengkap aplikasi web.',
            ])
            ->and($sheet->getCell('E2')->getDataType())->toBe(DataType::TYPE_NUMERIC)
            ->and($sheet->getCell('F2')->getDataType())->toBe(DataType::TYPE_STRING);
    } finally {
        @unlink($tempFile);
    }
});
