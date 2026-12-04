<?php

use App\Actions\SyncEmployeeActivitiesFromSister;
use App\Models\Account;
use App\Models\Book;
use App\Models\CommunityService;
use App\Models\Employee;
use App\Models\EmployeeAccount;
use App\Models\EmployeeCertification;
use App\Models\Lecturer;
use App\Models\Permission;
use App\Models\Publication;
use App\Models\Research;
use App\Models\Training;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Sleep;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;
use function Pest\Laravel\travelTo;

const ACTIVITY_SISTER_URL = 'https://activity-sister.test/ws.php/1.0';

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    config([
        'inertia.ssr.enabled' => false,
        'services.sister.url' => ACTIVITY_SISTER_URL,
        'services.sister.username' => 'operator',
        'services.sister.password' => 'secret',
        'services.sister.id_pengguna' => 'pengguna-1',
    ]);
    Http::preventStrayRequests();
    Log::spy();
    travelTo('2026-06-15');

    $this->sister = Account::factory()->create(['name' => Account::SISTER]);

    $this->employee = Employee::factory()->create(['name' => 'Budi']);
    Lecturer::factory()->create(['id' => $this->employee->id]);
    EmployeeAccount::factory()->create([
        'account_id' => $this->sister->id,
        'employee_id' => $this->employee->id,
        'employee_account_id' => 'sdm-budi',
    ]);

    $this->colleague = Employee::factory()->create(['name' => 'Sari']);
    EmployeeAccount::factory()->create([
        'account_id' => $this->sister->id,
        'employee_id' => $this->colleague->id,
        'employee_account_id' => 'sdm-sari',
    ]);
});

/**
 * Fake SISTER answering the activity endpoints. Lists carry a summary, the
 * detail endpoints the rest, as in SISTER.
 *
 * Only the first page of a list has records. Calling it again replaces the
 * answers of the earlier call.
 *
 * @param  array<string, mixed>  $overrides  responses by URL path, replacing the defaults; null answers 404
 */
function fakeSisterActivities(array $overrides = []): void
{
    $people = [
        ['nama' => 'SARI', 'jenis' => 'Dosen', 'id_sdm' => 'sdm-sari', 'peran' => 'Ketua', 'urutan' => 1, 'corresponding_author' => true],
        ['nama' => 'BUDI', 'jenis' => 'Dosen', 'id_sdm' => 'sdm-budi', 'peran' => 'Anggota', 'urutan' => 2, 'corresponding_author' => false],
        ['nama' => 'MAHASISWA', 'jenis' => 'Mahasiswa', 'id_sdm' => null, 'peran' => 'Anggota', 'urutan' => 3],
        ['nama' => 'DOSEN LUAR', 'jenis' => 'Dosen', 'id_sdm' => 'sdm-unknown', 'peran' => 'Anggota', 'urutan' => 4],
    ];

    $responses = [
        '/diklat/dik-1' => ['id' => 'dik-1', 'nama' => 'Pelatihan Applied Approach', 'penyelenggara' => 'LP3M', 'tahun' => 2018, 'lokasi' => 'Padang', 'tanggal_mulai' => '2018-01-15', 'tanggal_selesai' => '2018-02-01', 'jumlah_jam' => 48],
        '/diklat' => [['id' => 'dik-1', 'nama' => 'Pelatihan Applied Approach', 'penyelenggara' => 'LP3M', 'tahun' => 2018]],
        '/sertifikasi_profesi' => [[
            'id' => 'ser-1',
            'jenis_sertifikasi' => 'Sertifikasi Profesi',
            'bidang_studi' => 'Jaringan Komputer',
            'sk_sertifikasi' => 'SK-1',
            'nama_lembaga_sertifikasi' => 'BNSP',
            'terhitung_mulai_tanggal' => '2019-09-21',
            'terhitung_sampai_tanggal' => '2023-09-21',
            'nomor_registrasi' => 'REG-1',
            'tahun_sertifikasi' => 2019,
        ]],
        '/penelitian/pen-1' => ['id' => 'pen-1', 'judul' => 'Penelitian IoT', 'tahun_pelaksanaan' => 2025, 'dana_dikti' => 50000000, 'dana_perguruan_tinggi' => 25000000, 'dana_institusi_lain' => 0, 'anggota' => $people],
        '/penelitian' => [['id' => 'pen-1', 'judul' => 'Penelitian IoT', 'tahun_pelaksanaan' => 2025]],
        '/pengabdian/abd-1' => ['id' => 'abd-1', 'judul' => 'Pelatihan Guru', 'tahun_pelaksanaan' => 2026, 'lokasi' => 'Solok', 'dana_perguruan_tinggi' => 10000000, 'anggota' => $people],
        '/pengabdian' => [['id' => 'abd-1', 'judul' => 'Pelatihan Guru', 'tahun_pelaksanaan' => 2026]],
        '/publikasi/pub-book' => ['id' => 'pub-book', 'judul' => 'Buku Jaringan', 'jenis_publikasi' => 'Buku referensi', 'tanggal' => '2021-03-01', 'penerbit' => 'Andalas Press', 'isbn' => '978-1', 'penulis' => $people],
        '/publikasi/pub-journal' => ['id' => 'pub-journal', 'judul' => 'Artikel Jurnal', 'jenis_publikasi' => 'Jurnal internasional bereputasi', 'tanggal' => '2022-05-10', 'quartile' => 2, 'nama_jurnal' => 'IJET', 'volume' => 5, 'nomor' => 1, 'halaman' => '10-20', 'doi' => 'https://doi.org/10.1/x', 'issn' => null, 'e_issn' => '2222-3333', 'tautan' => 'https://example.org/a', 'id_litabmas' => 'pen-1', 'penulis' => $people],
        '/publikasi/pub-proceeding' => ['id' => 'pub-proceeding', 'judul' => 'Makalah Seminar', 'jenis_publikasi' => 'Prosiding seminar nasional', 'tanggal' => '2023-08-20', 'nama_jurnal' => 'Semnas TI', 'volume' => 0, 'nomor' => 0, 'penerbit' => 'FTI', 'isbn' => '978-2', 'halaman' => '1-5', 'penulis' => []],
        '/publikasi' => [
            ['id' => 'pub-book', 'judul' => 'Buku Jaringan', 'jenis_publikasi' => 'Buku referensi', 'tanggal' => '2021-03-01'],
            ['id' => 'pub-journal', 'judul' => 'Artikel Jurnal', 'jenis_publikasi' => 'Jurnal internasional bereputasi', 'tanggal' => '2022-05-10', 'quartile' => 2],
            ['id' => 'pub-proceeding', 'judul' => 'Makalah Seminar', 'jenis_publikasi' => 'Prosiding seminar nasional', 'tanggal' => '2023-08-20'],
            ['id' => 'pub-patent', 'judul' => 'Paten Alat', 'jenis_publikasi' => 'Paten nasional', 'tanggal' => '2020-01-01'],
            ['id' => 'pub-other-book', 'judul' => 'Buku Ajar', 'jenis_publikasi' => 'Buku lainnya', 'tanggal' => '2020-01-01'],
        ],
        ...$overrides,
    ];

    $alreadyFaked = app()->bound('sister.fake');
    app()->instance('sister.fake', $responses);

    if ($alreadyFaked) {
        return;
    }

    Http::fake(function (Request $request) {
        $path = str_replace(ACTIVITY_SISTER_URL, '', strtok($request->url(), '?'));

        if ($path === '/authorize') {
            return Http::response(['token' => 'sister-token']);
        }

        if ($path === '/diklat/dik-1' && app()->bound('sister.failing') && app('sister.failing')()) {
            throw new ConnectionException('Connection reset');
        }

        if ((int) ($request['page'] ?? 1) > 1) {
            return Http::response([]);
        }

        return isset(app('sister.fake')[$path])
            ? Http::response(app('sister.fake')[$path])
            : Http::response(['detail' => 'Data tidak ditemukan'], 404);
    });
}

it('synchronizes trainings and certifications from SISTER', function () {
    fakeSisterActivities();

    $result = app(SyncEmployeeActivitiesFromSister::class)->handle($this->employee);

    expect($result)->toMatchArray(['trainings' => 1, 'certifications' => 1]);

    expect($this->employee->trainings()->sole())
        ->title->toBe('Pelatihan Applied Approach')
        ->provider->toBe('LP3M')
        ->location->toBe('Padang')
        ->hours->toBe(48)
        ->source->toBe('SISTER')
        ->source_id->toBe('dik-1')
        ->and($this->employee->trainings()->sole()->start_date->toDateString())->toBe('2018-01-15')
        ->and($this->employee->trainings()->sole()->end_date->toDateString())->toBe('2018-02-01');

    $certification = EmployeeCertification::where('employee_id', $this->employee->id)->sole();

    expect($certification)
        ->name->toBe('Sertifikasi Profesi - Jaringan Komputer')
        ->institution->toBe('BNSP')
        ->certification_number->toBe('REG-1')
        ->source_id->toBe('ser-1')
        ->and($certification->issue_date->toDateString())->toBe('2019-09-21')
        ->and($certification->expiry_date->toDateString())->toBe('2023-09-21');
});

it('synchronizes research and community services with the members who are employees', function () {
    fakeSisterActivities();

    $result = app(SyncEmployeeActivitiesFromSister::class)->handle($this->employee);

    expect($result)->toMatchArray(['research' => 1, 'community_services' => 1]);

    $research = Research::where('source_id', 'pen-1')->sole();

    expect($research)
        ->title->toBe('Penelitian IoT')
        ->funding_source->toBe('DIKTI, Perguruan Tinggi')
        ->budget->toBe('75000000.00')
        ->status->toBe('completed')
        ->and($research->start_date->toDateString())->toBe('2025-01-01')
        ->and($research->end_date->toDateString())->toBe('2025-12-31')
        ->and($research->researchMembers()->pluck('role', 'user_id')->all())->toEqual([
            $this->colleague->id => 'Ketua',
            $this->employee->id => 'Anggota',
        ]);

    $service = CommunityService::where('source_id', 'abd-1')->sole();

    expect($service)
        ->title->toBe('Pelatihan Guru')
        ->location->toBe('Solok')
        ->funding_source->toBe('Perguruan Tinggi')
        ->status->toBe('ongoing')
        ->and($service->communityServiceMembers()->pluck('role', 'user_id')->all())->toEqual([
            $this->colleague->id => 'Ketua',
            $this->employee->id => 'Anggota',
        ]);
});

it('synchronizes reference books, journal articles and proceedings and leaves other publications out', function () {
    fakeSisterActivities();

    $result = app(SyncEmployeeActivitiesFromSister::class)->handle($this->employee);

    expect($result)->toMatchArray(['books' => 1, 'publications' => 2]);

    $book = Book::sole();

    expect($book)
        ->title->toBe('Buku Jaringan')
        ->type->toBe('Buku referensi')
        ->publisher->toBe('Andalas Press')
        ->publication_year->toBe(2021)
        ->isbn->toBe('978-1')
        ->source_id->toBe('pub-book')
        ->and($book->authors()->pluck('users.id')->sort()->values()->all())
        ->toEqual(collect([$this->employee->id, $this->colleague->id])->sort()->values()->all());

    $journal = Publication::where('source_id', 'pub-journal')->sole();

    expect($journal)
        ->title->toBe('Artikel Jurnal')
        ->doi->toBe('10.1/x')
        ->url->toBe('https://example.org/a')
        ->research_id->toBe(Research::where('source_id', 'pen-1')->value('id'))
        ->and($journal->publication_date->toDateString())->toBe('2022-05-10')
        ->and($journal->journalPublication)
        ->journal_name->toBe('IJET')
        ->issn->toBe('2222-3333')
        ->volume->toBe('5')
        ->issue->toBe('1')
        ->pages->toBe('10-20')
        ->quartile->toBe('Q2')
        ->and($journal->conferenceProceeding)->toBeNull()
        ->and($journal->publicationAuthors()->orderBy('author_order')->get(['user_id', 'author_order', 'is_corresponding'])->toArray())->toEqual([
            ['user_id' => $this->colleague->id, 'author_order' => 1, 'is_corresponding' => true],
            ['user_id' => $this->employee->id, 'author_order' => 2, 'is_corresponding' => false],
        ]);

    $proceeding = Publication::where('source_id', 'pub-proceeding')->sole();

    expect($proceeding->conferenceProceeding)
        ->conference_name->toBe('Semnas TI')
        ->publisher->toBe('FTI')
        ->isbn->toBe('978-2')
        ->and($proceeding->journalPublication)->toBeNull()
        ->and($proceeding->publicationAuthors()->sole()->user_id)->toBe($this->employee->id);

    expect(Publication::count())->toBe(2);
    Http::assertNotSent(fn (Request $request) => str_contains($request->url(), 'pub-patent') || str_contains($request->url(), 'pub-other-book'));
});

it('updates the synchronized records on a later sync, also of a co-author, and keeps records entered by hand', function () {
    $manualResearch = Research::factory()->create(['title' => 'Penelitian IoT']);
    $manualBook = Book::factory()->create(['title' => 'Buku Jaringan']);
    fakeSisterActivities();

    app(SyncEmployeeActivitiesFromSister::class)->handle($this->employee);

    fakeSisterActivities([
        '/penelitian/pen-1' => ['id' => 'pen-1', 'judul' => 'Penelitian IoT Lanjutan', 'tahun_pelaksanaan' => 2025, 'anggota' => []],
    ]);

    app(SyncEmployeeActivitiesFromSister::class)->handle($this->colleague);

    expect(Research::count())->toBe(2)
        ->and(Research::where('source_id', 'pen-1')->sole()->title)->toBe('Penelitian IoT Lanjutan')
        ->and($manualResearch->fresh()->source)->toBeNull()
        ->and(Research::where('source_id', 'pen-1')->sole()->researchMembers()->count())->toBe(2)
        ->and(Book::count())->toBe(2)
        ->and($manualBook->fresh()->source)->toBeNull()
        ->and(Publication::count())->toBe(2)
        ->and(CommunityService::count())->toBe(1)
        ->and(Training::count())->toBe(1)
        ->and(Training::sole()->employees()->count())->toBe(2)
        ->and(EmployeeCertification::count())->toBe(2);
});

it('falls back to the list record when SISTER has no detail', function () {
    fakeSisterActivities([
        '/diklat/dik-1' => null,
        '/sertifikasi_profesi' => [['id' => 'ser-2', 'jenis_sertifikasi' => 'Sertifikasi Profesi', 'tahun_sertifikasi' => 2020]],
    ]);

    app(SyncEmployeeActivitiesFromSister::class)->handle($this->employee);

    $training = Training::sole();
    $certification = EmployeeCertification::sole();

    expect($training->start_date->toDateString())->toBe('2018-01-01')
        ->and($training->end_date->toDateString())->toBe('2018-01-01')
        ->and($certification->name)->toBe('Sertifikasi Profesi')
        ->and($certification->institution)->toBe('-')
        ->and($certification->issue_date->toDateString())->toBe('2020-01-01');
});

it('reads every page of a paginated SISTER list', function () {
    $firstPage = array_map(fn (int $number): array => ['id' => "pat-{$number}", 'judul' => "Paten {$number}", 'jenis_publikasi' => 'Paten nasional'], range(1, 100));

    fakeSisterActivities(['/publikasi' => $firstPage]);

    app(SyncEmployeeActivitiesFromSister::class)->handle($this->employee);

    Http::assertSent(fn (Request $request) => str_contains($request->url(), '/publikasi?') && (int) $request['page'] === 2 && (int) $request['per_page'] === 100);
    Http::assertNotSent(fn (Request $request) => str_contains($request->url(), '/publikasi?') && (int) $request['page'] === 3);
});

it('reports the synchronized activities from the synchronize button', function () {
    $admin = User::find(Employee::factory()->create()->id);
    $admin->syncRoles([]);
    $admin->givePermissionTo(Permission::findOrCreate('hr.manage', 'web'), Permission::findOrCreate('hr.view', 'web'));
    fakeSisterActivities();

    actingAs($admin)->post(route('employees.sync', [$this->employee, $this->sister]))
        ->assertRedirect()
        ->assertInertiaFlash('toast.type', 'success')
        ->assertInertiaFlash('toast.message', 'Synchronized Budi with SISTER: 0 education, 0 functional position, 0 rank, 0 additional assignment and 0 family member records. Activities: 1 training, 1 certification, 1 research, 1 community service, 1 book and 2 publication records.');

    expect(Publication::count())->toBe(2);
});

it('tries a detail again when SISTER drops the connection', function () {
    Sleep::fake();
    fakeSisterActivities(['/penelitian' => [], '/pengabdian' => [], '/publikasi' => []]);
    $attempts = 0;
    app()->instance('sister.failing', function () use (&$attempts): bool {
        return ++$attempts === 1;
    });

    app(SyncEmployeeActivitiesFromSister::class)->handle($this->employee);

    expect($attempts)->toBe(2)
        ->and(Training::sole()->hours)->toBe(48);
});
