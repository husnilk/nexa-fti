<?php

use App\Actions\SyncEmployeeFromSister;
use App\Models\Account;
use App\Models\Employee;
use App\Models\EmployeeAccount;
use App\Models\EmployeeEducationHistory;
use App\Models\EmployeeFamilyMember;
use App\Models\EmployeeFunctionalHistory;
use App\Models\EmployeePositionHistory;
use App\Models\EmployeeRank;
use App\Models\EmployeeRankHistory;
use App\Models\FunctionalPosition;
use App\Models\Lecturer;
use App\Models\Permission;
use App\Models\Position;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

const SYNC_SISTER_URL = 'https://sync-sister.test/ws.php/1.0';

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    config([
        'inertia.ssr.enabled' => false,
        'services.sister.url' => SYNC_SISTER_URL,
        'services.sister.username' => 'operator',
        'services.sister.password' => 'secret',
        'services.sister.id_pengguna' => 'pengguna-1',
    ]);
    Http::preventStrayRequests();
    Log::spy();

    $this->admin = User::find(Employee::factory()->create()->id);
    $this->admin->syncRoles([]);
    $this->admin->givePermissionTo(Permission::findOrCreate('hr.manage', 'web'), Permission::findOrCreate('hr.view', 'web'));

    $this->employee = Employee::factory()->create(['name' => 'Budi']);
    Lecturer::factory()->create(['id' => $this->employee->id]);
    $this->sister = Account::factory()->create(['name' => Account::SISTER]);
    EmployeeAccount::factory()->create([
        'account_id' => $this->sister->id,
        'employee_id' => $this->employee->id,
        'employee_account_id' => 'sdm-budi',
    ]);

    $this->lektor = FunctionalPosition::factory()->create(['name' => 'Lektor Kepala']);
    $this->rank = EmployeeRank::factory()->create(['code' => 'III/b', 'name' => 'Penata Muda Tingkat I']);

    $this->head = Position::factory()->create(['name' => 'Ketua Departemen']);
});

/**
 * Fake SISTER answering each history endpoint with the given records.
 *
 * @param  array<string, mixed>  $overrides
 */
function fakeSisterHistories(array $overrides = []): void
{
    Http::fake([
        SYNC_SISTER_URL.'/authorize' => Http::response(['token' => 'sister-token']),
        SYNC_SISTER_URL.'/pendidikan_formal*' => Http::response($overrides['pendidikan_formal'] ?? [[
            'id' => 'pend-1',
            'jenjang_pendidikan' => 'S3',
            'gelar_akademik' => 'Dr.',
            'bidang_studi' => 'Ilmu Komputer',
            'nama_perguruan_tinggi' => 'Universitas Andalas',
            'tahun_lulus' => '2015',
        ]]),
        SYNC_SISTER_URL.'/jabatan_fungsional*' => Http::response($overrides['jabatan_fungsional'] ?? [[
            'id' => 'jab-1',
            'jabatan_fungsional' => 'lektor kepala',
            'sk' => 'SK/JF/2019',
            'tanggal_mulai' => '2019-04-01',
        ]]),
        SYNC_SISTER_URL.'/kepangkatan*' => Http::response($overrides['kepangkatan'] ?? [[
            'id' => 'pkt-1',
            'pangkat_golongan' => 'III/b (Penata Muda Tingkat I)',
            'sk' => 'SK/PKT/2018',
            'tanggal_mulai' => '2018-10-01',
        ]]),
        SYNC_SISTER_URL.'/diklat*' => Http::response([]),
        SYNC_SISTER_URL.'/sertifikasi_profesi*' => Http::response([]),
        SYNC_SISTER_URL.'/penelitian*' => Http::response([]),
        SYNC_SISTER_URL.'/pengabdian*' => Http::response([]),
        SYNC_SISTER_URL.'/publikasi*' => Http::response([]),
        SYNC_SISTER_URL.'/data_pribadi/keluarga/*' => Http::response($overrides['keluarga'] ?? [
            'id_status_kawin' => 1,
            'status_kawin' => 'Kawin',
            'nama_pasangan' => 'Handayani',
            'nip_pasangan' => '198001012005012001',
            'id_pekerjaan_pasangan' => 2,
            'pekerjaan_pasangan' => 'PNS/TNI/Polri',
        ]),
        SYNC_SISTER_URL.'/tugas_tambahan*' => Http::response($overrides['tugas_tambahan'] ?? [[
            'id' => 'tgs-1',
            'jenis_tugas' => 'Ketua Departemen',
            'unit_kerja' => 'Informatika',
            'tanggal_mulai_tugas' => '2020-01-01',
            'tanggal_selesai_tugas' => '2024-01-01',
        ]]),
    ]);
}

it('synchronizes the education, functional position and rank histories from SISTER', function () {
    fakeSisterHistories();

    actingAs($this->admin)->post(route('employees.sync', [$this->employee, $this->sister]))
        ->assertRedirect()
        ->assertInertiaFlash('toast.type', 'success');

    expect(EmployeeEducationHistory::where('employee_id', $this->employee->id)->sole())
        ->degree->toBe('S3')
        ->academic_decree->toBe('Dr.')
        ->major->toBe('Ilmu Komputer')
        ->institution->toBe('Universitas Andalas')
        ->end_year->toBe(2015)
        ->start_year->toBeNull()
        ->source->toBe('SISTER')
        ->source_id->toBe('pend-1');

    expect(EmployeeFunctionalHistory::where('employee_id', $this->employee->id)->sole())
        ->functional_position_id->toBe($this->lektor->id)
        ->decree_number->toBe('SK/JF/2019')
        ->start_date->toDateString()->toBe('2019-04-01')
        ->source->toBe('SISTER');

    expect(EmployeeRankHistory::where('employee_id', $this->employee->id)->sole())
        ->employee_rank_id->toBe($this->rank->id)
        ->decree_number->toBe('SK/PKT/2018')
        ->start_date->toDateString()->toBe('2018-10-01')
        ->source->toBe('SISTER');

    expect(EmployeePositionHistory::where('employee_id', $this->employee->id)->sole())
        ->position_id->toBe($this->head->id)
        ->start_date->toDateString()->toBe('2020-01-01')
        ->end_date->toDateString()->toBe('2024-01-01')
        ->decree_number->toBeNull()
        ->source->toBe('SISTER')
        ->source_id->toBe('tgs-1');

    foreach (['pendidikan_formal', 'jabatan_fungsional', 'kepangkatan', 'tugas_tambahan'] as $path) {
        Http::assertSent(fn (Request $request) => str_starts_with($request->url(), SYNC_SISTER_URL.'/'.$path)
            && $request['id_sdm'] === 'sdm-budi'
            && $request->hasHeader('Authorization', 'Bearer sister-token'));
    }
});

it('updates the synchronized records on a second sync instead of adding them again', function () {
    fakeSisterHistories();
    $sync = app(SyncEmployeeFromSister::class);

    $sync->handle($this->employee);
    $sync->handle($this->employee);

    expect(EmployeeEducationHistory::where('employee_id', $this->employee->id)->count())->toBe(1)
        ->and(EmployeeFunctionalHistory::where('employee_id', $this->employee->id)->count())->toBe(1)
        ->and(EmployeeRankHistory::where('employee_id', $this->employee->id)->count())->toBe(1)
        ->and(EmployeePositionHistory::where('employee_id', $this->employee->id)->count())->toBe(1)
        ->and(EmployeeFamilyMember::where('employee_id', $this->employee->id)->count())->toBe(1);
});

it('synchronizes the marital status and spouse from SISTER and keeps family members entered by hand', function () {
    $this->employee->update(['gender' => 'male', 'marital_status' => '-']);
    $child = EmployeeFamilyMember::factory()->create(['employee_id' => $this->employee->id, 'relationship' => 'child']);
    fakeSisterHistories();

    actingAs($this->admin)->post(route('employees.sync', [$this->employee, $this->sister]))
        ->assertInertiaFlash('toast.message', 'Synchronized Budi with SISTER: 1 education, 1 functional position, 1 rank, 1 additional assignment and 1 family member records. Activities: 0 training, 0 certification, 0 research, 0 community service, 0 book and 0 publication records.');

    expect($this->employee->fresh()->marital_status)->toBe('Married')
        ->and($child->fresh())->not->toBeNull()
        ->and(EmployeeFamilyMember::where('employee_id', $this->employee->id)->where('source', 'SISTER')->sole())
        ->relationship->toBe('spouse')
        ->name->toBe('Handayani')
        ->gender->toBe('female')
        ->occupation->toBe('PNS/TNI/Polri')
        ->notes->toBe('NIP: 198001012005012001');

    Http::assertSent(fn (Request $request) => $request->url() === SYNC_SISTER_URL.'/data_pribadi/keluarga/sdm-budi');
});

it('saves no spouse when SISTER names none', function () {
    fakeSisterHistories(['keluarga' => [
        'id_status_kawin' => 0,
        'status_kawin' => 'Belum Kawin',
        'nama_pasangan' => null,
        'nip_pasangan' => null,
        'id_pekerjaan_pasangan' => 0,
        'pekerjaan_pasangan' => null,
    ]]);

    $result = app(SyncEmployeeFromSister::class)->handle($this->employee);

    expect($result['family'])->toBe(0)
        ->and($this->employee->fresh()->marital_status)->toBe('Not Married')
        ->and(EmployeeFamilyMember::where('employee_id', $this->employee->id)->exists())->toBeFalse();
});

it('matches an assignment by pattern and prefers the closest names', function () {
    $dean = Position::factory()->create(['name' => 'Dekan']);
    Position::factory()->create(['name' => 'Wakil Dekan Bidang Akademik']);
    fakeSisterHistories(['tugas_tambahan' => [
        // "Dekan" matches both positions by LIKE; the closer name wins.
        ['id' => 'tgs-a', 'jenis_tugas' => 'dekan', 'unit_kerja' => 'Teknologi Informasi', 'tanggal_mulai_tugas' => '2021-01-01'],
        // The position name inside a longer SISTER task name.
        ['id' => 'tgs-b', 'jenis_tugas' => 'Ketua Departemen Informatika', 'unit_kerja' => 'Fakultas Teknologi Informasi', 'tanggal_mulai_tugas' => '2019-01-01'],
    ]]);

    $result = app(SyncEmployeeFromSister::class)->handle($this->employee);

    expect($result['positions'])->toBe(2)
        ->and(EmployeePositionHistory::where('source_id', 'tgs-a')->sole())
        ->position_id->toBe($dean->id)
        ->end_date->toBeNull()
        ->and(EmployeePositionHistory::where('source_id', 'tgs-b')->sole()->position_id)->toBe($this->head->id);
});

it('escapes LIKE wildcards in SISTER names', function () {
    expect(SyncEmployeeFromSister::matchingNames(Position::class, '%'))->toBe([])
        ->and(SyncEmployeeFromSister::matchingNames(Position::class, 'Ketua_Departemen'))->toBe([]);
});

it('keeps the records entered by hand', function () {
    $manual = EmployeeEducationHistory::create([
        'employee_id' => $this->employee->id,
        'degree' => 'S1',
        'institution' => 'Universitas Andalas',
        'start_year' => 2005,
        'end_year' => 2009,
    ]);
    fakeSisterHistories();

    app(SyncEmployeeFromSister::class)->handle($this->employee);

    expect($manual->fresh())->not->toBeNull()->source->toBeNull()
        ->and(EmployeeEducationHistory::where('employee_id', $this->employee->id)->count())->toBe(2);
});

it('skips and reports a functional position or rank not in the reference data', function () {
    fakeSisterHistories([
        'jabatan_fungsional' => [['id' => 'jab-x', 'jabatan_fungsional' => 'Guru Besar Tamu', 'sk' => 'X', 'tanggal_mulai' => '2020-01-01']],
        'kepangkatan' => [['id' => 'pkt-x', 'pangkat_golongan' => 'IV/e (Pembina Utama)', 'sk' => 'Y', 'tanggal_mulai' => '2020-01-01']],
        'tugas_tambahan' => [['id' => 'tgs-x', 'jenis_tugas' => 'Rektor', 'unit_kerja' => 'Universitas Lain', 'tanggal_mulai_tugas' => '2020-01-01']],
    ]);

    actingAs($this->admin)->post(route('employees.sync', [$this->employee, $this->sister]))
        ->assertInertiaFlash('toast.type', 'warning');

    expect(EmployeeFunctionalHistory::where('employee_id', $this->employee->id)->exists())->toBeFalse()
        ->and(EmployeeRankHistory::where('employee_id', $this->employee->id)->exists())->toBeFalse()
        ->and(EmployeePositionHistory::where('employee_id', $this->employee->id)->exists())->toBeFalse()
        ->and(EmployeeEducationHistory::where('employee_id', $this->employee->id)->exists())->toBeTrue();
});

it('treats a 404 from SISTER as no records', function () {
    Http::fake([
        SYNC_SISTER_URL.'/authorize' => Http::response(['token' => 'sister-token']),
        SYNC_SISTER_URL.'/pendidikan_formal*' => Http::response(['detail' => 'Data tidak ditemukan'], 404),
        SYNC_SISTER_URL.'/jabatan_fungsional*' => Http::response([]),
        SYNC_SISTER_URL.'/tugas_tambahan*' => Http::response(['detail' => 'Data tidak ditemukan'], 404),
        SYNC_SISTER_URL.'/data_pribadi/keluarga/*' => Http::response(['detail' => 'Data tidak ditemukan'], 404),
        SYNC_SISTER_URL.'/kepangkatan*' => Http::response([[
            'id' => 'pkt-1',
            'pangkat_golongan' => 'III/b (Penata Muda Tingkat I)',
            'sk' => 'SK/PKT/2018',
            'tanggal_mulai' => '2018-10-01',
        ]]),
    ]);

    $result = app(SyncEmployeeFromSister::class)->handle($this->employee);

    expect($result['education'])->toBe(0)
        ->and($result['family'])->toBe(0)
        ->and($result['ranks'])->toBe(1);
});

it('does not ask SISTER for functional positions of a non-lecturer', function () {
    $staff = Employee::factory()->create();
    EmployeeAccount::factory()->create([
        'account_id' => $this->sister->id,
        'employee_id' => $staff->id,
        'employee_account_id' => 'sdm-staff',
    ]);
    fakeSisterHistories();

    $result = app(SyncEmployeeFromSister::class)->handle($staff);

    expect($result['functional_positions'])->toBe(0);
    Http::assertNotSent(fn (Request $request) => str_contains($request->url(), '/jabatan_fungsional'));
});

it('splits a SISTER pangkat_golongan into code and name', function () {
    expect(SyncEmployeeFromSister::parseRank('III/b (Penata Muda Tingkat I)'))->toBe(['code' => 'III/b', 'name' => 'Penata Muda Tingkat I'])
        ->and(SyncEmployeeFromSister::parseRank('IV/a'))->toBe(['code' => 'IV/a', 'name' => null])
        ->and(SyncEmployeeFromSister::parseRank(' '))->toBeNull();
});

it('shows an error when the employee is not linked to SISTER', function () {
    $other = Account::factory()->create(['name' => 'SIAKAD']);
    $employee = Employee::factory()->create();
    EmployeeAccount::factory()->create(['account_id' => $other->id, 'employee_id' => $employee->id]);

    actingAs($this->admin)->post(route('employees.sync', [$employee, $other]))
        ->assertInertiaFlash('toast.type', 'error');

    actingAs($this->admin)->post(route('employees.sync', [$employee, $this->sister]))
        ->assertNotFound();

    Http::assertNothingSent();
});

it('shows the SISTER error message', function () {
    Http::fake([
        SYNC_SISTER_URL.'/authorize' => Http::response(['token' => 'sister-token']),
        SYNC_SISTER_URL.'/*' => Http::response(['message' => 'error'], 500),
    ]);

    actingAs($this->admin)->post(route('employees.sync', [$this->employee, $this->sister]))
        ->assertInertiaFlash('toast.type', 'error');

    expect(EmployeeEducationHistory::where('employee_id', $this->employee->id)->exists())->toBeFalse();
});

it('forbids users who cannot update the employee', function () {
    $user = User::find(Employee::factory()->create()->id);
    $user->syncRoles([]);

    actingAs($user)->post(route('employees.sync', [$this->employee, $this->sister]))
        ->assertForbidden();

    Http::assertNothingSent();
});

it('lists the linked accounts in the synchronize menu', function () {
    actingAs($this->admin)->get(route('employees.show', $this->employee))
        ->assertInertia(fn (Assert $page) => $page
            ->has('syncAccounts', 1)
            ->where('syncAccounts.0.name', Account::SISTER)
            ->where('syncAccounts.0.syncable', true));
});
