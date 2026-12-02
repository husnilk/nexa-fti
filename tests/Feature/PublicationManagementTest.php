<?php

use App\Exports\PublicationExport;
use App\Models\ConferenceProceeding;
use App\Models\JournalPublication;
use App\Models\Permission;
use App\Models\Publication;
use App\Models\PublicationAuthor;
use App\Models\Research;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Inertia\Testing\AssertableInertia as Assert;
use Maatwebsite\Excel\Excel as ExcelFormat;
use Maatwebsite\Excel\Facades\Excel;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\IOFactory;

use function Pest\Laravel\travelTo;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    $this->user = User::factory()->create();

    Permission::findOrCreate('publication.view', 'web');
    Permission::findOrCreate('publication.manage', 'web');
    Permission::findOrCreate('publication.manage', 'web');
    Permission::findOrCreate('publication.manage', 'web');
});

test('user without publication permission cannot view publication index', function () {
    $this->actingAs($this->user)
        ->get(route('publications.index'))
        ->assertForbidden();
});

test('user with publication permission can view publication index', function () {
    $this->user->givePermissionTo('publication.view');

    $this->actingAs($this->user)
        ->get(route('publications.index'))
        ->assertSuccessful();
});

test('user can create journal publication', function () {
    $this->withoutExceptionHandling();
    $this->user->givePermissionTo('publication.manage');

    $this->actingAs($this->user)
        ->from(route('publications.index'))
        ->postJson(route('publications.store'), [
            'type' => 'journal',
            'title' => 'New Journal Publication',
            'publication_date' => now()->toDateString(),
            'journal_name' => 'Tech Journal',
        ])
        ->assertRedirect(route('publications.index'));

    $this->assertDatabaseHas('publications', [
        'title' => 'New Journal Publication',
    ]);

    $publication = Publication::where('title', 'New Journal Publication')->first();

    $this->assertDatabaseHas('journal_publications', [
        'id' => $publication->id,
        'journal_name' => 'Tech Journal',
    ]);
});

test('user can create conference publication', function () {
    $this->user->givePermissionTo('publication.manage');

    $this->actingAs($this->user)
        ->from(route('publications.index'))
        ->postJson(route('publications.store'), [
            'type' => 'conference',
            'title' => 'New Conference Publication',
            'publication_date' => now()->toDateString(),
            'conference_name' => 'Tech Conference 2026',
        ])
        ->assertRedirect(route('publications.index'));

    $this->assertDatabaseHas('publications', [
        'title' => 'New Conference Publication',
    ]);

    $publication = Publication::where('title', 'New Conference Publication')->first();

    $this->assertDatabaseHas('conference_proceedings', [
        'id' => $publication->id,
        'conference_name' => 'Tech Conference 2026',
    ]);
});

test('user can update publication type from journal to conference', function () {
    $this->user->givePermissionTo('publication.manage');
    $this->user->givePermissionTo('publication.manage');

    $this->actingAs($this->user)
        ->postJson(route('publications.store'), [
            'type' => 'journal',
            'title' => 'Old Journal',
            'publication_date' => now()->toDateString(),
            'journal_name' => 'Old Tech Journal',
        ]);

    $publication = Publication::where('title', 'Old Journal')->first();

    $this->actingAs($this->user)
        ->from(route('publications.index'))
        ->patchJson(route('publications.update', $publication), [
            'type' => 'conference',
            'title' => 'Updated Conference',
            'publication_date' => now()->toDateString(),
            'conference_name' => 'New Conference',
        ])
        ->assertRedirect(route('publications.index'));

    $this->assertDatabaseHas('publications', [
        'id' => $publication->id,
        'title' => 'Updated Conference',
    ]);

    $this->assertDatabaseHas('conference_proceedings', [
        'id' => $publication->id,
        'conference_name' => 'New Conference',
    ]);

    $this->assertDatabaseMissing('journal_publications', [
        'id' => $publication->id,
    ]);
});

test('user can add author to publication', function () {
    $this->user->givePermissionTo('publication.manage');
    $this->user->givePermissionTo('publication.manage');

    $this->actingAs($this->user)
        ->postJson(route('publications.store'), [
            'type' => 'journal',
            'title' => 'Authored Journal',
            'publication_date' => now()->toDateString(),
            'journal_name' => 'Author Journal',
        ]);

    $publication = Publication::where('title', 'Authored Journal')->first();
    $authorUser = User::factory()->create();

    $this->actingAs($this->user)
        ->postJson(route('publication-authors.store'), [
            'publication_id' => $publication->id,
            'author_id' => $authorUser->id,
            'user_id' => $authorUser->id,
            'author_order' => 1,
            'is_corresponding' => true,
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('publication_authors', [
        'publication_id' => $publication->id,
        'author_id' => $authorUser->id,
        'user_id' => $authorUser->id,
        'author_order' => 1,
        'is_corresponding' => 1, // true in SQLite
    ]);
});

test('publication index filters by type and venue name', function () {
    $this->user->givePermissionTo('publication.view');
    $journal = Publication::factory()->create(['title' => 'Batik Recognition']);
    JournalPublication::factory()->create(['id' => $journal->id, 'journal_name' => 'Jurnal Informatika']);
    $conference = Publication::factory()->create(['title' => 'Songket Recognition']);
    ConferenceProceeding::factory()->create(['id' => $conference->id, 'conference_name' => 'Informatika Summit']);

    $this->actingAs($this->user)
        ->get(route('publications.index', ['search' => 'informatika', 'type' => 'conference']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('publications/index')
            ->has('publications.data', 1)
            ->where('publications.data.0.title', 'Songket Recognition')
            ->where('publications.data.0.type', 'conference')
            ->where('summary.journal', 1)
            ->where('summary.conference', 1));
});

test('a publication saved without research is not linked to one', function () {
    $this->user->givePermissionTo('publication.manage');

    $this->actingAs($this->user)
        ->post(route('publications.store'), [
            'type' => 'journal',
            'title' => 'Standalone Article',
            'publication_date' => '2026-03-01',
            'journal_name' => 'Tech Journal',
            'research_id' => '',
        ])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('publications', ['title' => 'Standalone Article', 'research_id' => null]);
});

test('an author added by person alone is recorded as that author and only once', function () {
    $this->user->givePermissionTo('publication.manage');
    $publication = Publication::factory()->create();
    $authorUser = User::factory()->create();

    $this->actingAs($this->user)
        ->post(route('publication-authors.store'), [
            'publication_id' => $publication->id,
            'user_id' => $authorUser->id,
            'author_order' => 1,
        ])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('publication_authors', [
        'publication_id' => $publication->id,
        'user_id' => $authorUser->id,
        'author_id' => $authorUser->id,
    ]);

    $this->actingAs($this->user)
        ->post(route('publication-authors.store'), [
            'publication_id' => $publication->id,
            'user_id' => $authorUser->id,
            'author_order' => 2,
        ])
        ->assertSessionHasErrors('user_id');

    expect(PublicationAuthor::where('publication_id', $publication->id)->count())->toBe(1);
});

test('user without publication.view cannot download publications as Excel', function () {
    $this->actingAs($this->user)
        ->get(route('publications.export'))
        ->assertForbidden();
});

test('all publications or filtered publications can be downloaded as an Excel sheet', function () {
    Excel::fake();
    travelTo('2026-12-02 10:00:00');
    $this->user->givePermissionTo('publication.view');

    $journal = Publication::factory()->create([
        'title' => 'Batik CNN Analysis',
        'publication_date' => '2026-04-01',
    ]);
    JournalPublication::factory()->create([
        'id' => $journal->id,
        'journal_name' => 'Jurnal Informatika',
    ]);

    $conference = Publication::factory()->create([
        'title' => 'Songket Vision Paper',
        'publication_date' => '2025-11-15',
    ]);
    ConferenceProceeding::factory()->create([
        'id' => $conference->id,
        'conference_name' => 'Informatika Summit',
    ]);

    $this->actingAs($this->user)
        ->get(route('publications.export'))
        ->assertOk();

    Excel::assertDownloaded(
        'publications-2026-12-02.xlsx',
        fn (PublicationExport $export) => $export->query()->pluck('title')->all() === [
            'Batik CNN Analysis',
            'Songket Vision Paper',
        ],
    );

    $this->actingAs($this->user)
        ->get(route('publications.export', ['search' => 'informatika', 'type' => 'conference']))
        ->assertOk();

    Excel::assertDownloaded(
        'publications-2026-12-02.xlsx',
        fn (PublicationExport $export) => $export->query()->pluck('title')->all() === [
            'Songket Vision Paper',
        ],
    );
});

test('publication Excel sheet maps journal and conference details and keeps page ranges as text', function () {
    $firstAuthor = User::factory()->create(['name' => 'Budi Santoso']);
    $secondAuthor = User::factory()->create(['name' => 'Siti Aminah']);
    $research = Research::factory()->create(['title' => 'Batik Vision Grant']);

    $journal = Publication::factory()->create([
        'title' => 'Deep Batik Classification',
        'publication_date' => '2026-05-20',
        'doi' => '10.1234/jb.2026.01',
        'url' => 'https://example.test/paper',
        'abstract' => 'Classification study.',
        'research_id' => $research->id,
    ]);
    JournalPublication::factory()->create([
        'id' => $journal->id,
        'journal_name' => 'IJET',
        'publisher' => 'FTI Press',
        'issn' => '00123456',
        'volume' => '12',
        'issue' => '3',
        'pages' => '10-15',
        'indexing' => 'Scopus',
        'quartile' => 'Q1',
    ]);
    PublicationAuthor::factory()->create([
        'publication_id' => $journal->id,
        'author_id' => $firstAuthor->id,
        'user_id' => $firstAuthor->id,
        'author_order' => 1,
        'is_corresponding' => true,
    ]);
    PublicationAuthor::factory()->create([
        'publication_id' => $journal->id,
        'author_id' => $secondAuthor->id,
        'user_id' => $secondAuthor->id,
        'author_order' => 2,
        'is_corresponding' => false,
    ]);

    $raw = Excel::raw(
        new PublicationExport(Publication::query()->orderByDesc('publication_date')),
        ExcelFormat::XLSX,
    );

    $tempFile = tempnam(sys_get_temp_dir(), 'pub-export-');
    file_put_contents($tempFile, $raw);

    try {
        $spreadsheet = IOFactory::load($tempFile);
        $sheet = $spreadsheet->getActiveSheet();

        expect($sheet->getTitle())->toBe('Publications')
            ->and($sheet->rangeToArray('A2:R2', null, true, false)[0])->toBe([
                'Deep Batik Classification',
                'Journal',
                '2026-05-20',
                'Budi Santoso (Corresponding); Siti Aminah',
                'IJET',
                'FTI Press',
                '00123456',
                '12',
                '3',
                '10-15',
                'Scopus',
                'Q1',
                null,
                null,
                '10.1234/jb.2026.01',
                'https://example.test/paper',
                'Batik Vision Grant',
                'Classification study.',
            ])
            ->and($sheet->getCell('G2')->getDataType())->toBe(DataType::TYPE_STRING)
            ->and($sheet->getCell('J2')->getDataType())->toBe(DataType::TYPE_STRING);
    } finally {
        @unlink($tempFile);
    }
});
