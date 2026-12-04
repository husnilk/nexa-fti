<?php

use App\Actions\SisterToken;
use App\Models\Permission;
use App\Models\SisterAccount;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

const SISTER_URL = 'https://sister.test/ws.php/1.0';

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
    Permission::findOrCreate('hr.admin', 'web');
    Permission::findOrCreate('hr.manage', 'web');

    $this->admin = User::factory()->create();
    $this->admin->givePermissionTo('hr.admin');

    config([
        'inertia.ssr.enabled' => false,
        'services.sister.url' => SISTER_URL,
        'services.sister.username' => 'operator',
        'services.sister.password' => 'secret',
        'services.sister.id_pengguna' => 'pengguna-1',
    ]);

    Http::preventStrayRequests();
    // Keep the warnings of the simulated SISTER failures out of storage/logs.
    Log::spy();
});

/**
 * @param  list<array<string, mixed>>  $employees
 */
function fakeSister(array $employees): void
{
    Http::fake([
        SISTER_URL.'/authorize' => Http::response(['token' => 'sister-token']),
        SISTER_URL.'/referensi/sdm' => Http::response($employees),
    ]);
}

/**
 * @return array<string, string|null>
 */
function sisterEmployee(array $overrides = []): array
{
    return [
        'id_sdm' => 'sdm-1',
        'nama_sdm' => 'Budi Santoso',
        'nidn' => '0011223344',
        'nip' => '198001012005011001',
        'nuptk' => '',
        'nama_status_aktif' => 'Aktif',
        'nama_status_pegawai' => 'PNS',
        'jenis_sdm' => 'Dosen',
        ...$overrides,
    ];
}

it('is only open to users with hr.admin', function () {
    $user = User::factory()->create();
    $user->givePermissionTo('hr.manage');

    actingAs($user)->get(route('sister-accounts.index'))->assertForbidden();
    actingAs($user)->post(route('sister-accounts.sync'))->assertForbidden();

    Http::assertNothingSent();
});

it('lists the downloaded employees with search and type filters', function () {
    SisterAccount::factory()->create(['nama_sdm' => 'Budi Santoso', 'jenis_sdm' => 'Dosen']);
    SisterAccount::factory()->create(['nama_sdm' => 'Siti Aminah', 'jenis_sdm' => 'Tenaga Kependidikan', 'nama_status_aktif' => 'Tidak Aktif']);

    actingAs($this->admin)->get(route('sister-accounts.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('sister-accounts/index')
            ->has('accounts.data', 2)
            ->where('summary.total', 2)
            ->where('summary.active', 1)
            ->where('types', ['Dosen', 'Tenaga Kependidikan'])
            ->where('isConfigured', true));

    actingAs($this->admin)->get(route('sister-accounts.index', ['search' => 'Siti']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('accounts.data', 1)
            ->where('accounts.data.0.nama_sdm', 'Siti Aminah'));

    actingAs($this->admin)->get(route('sister-accounts.index', ['jenis_sdm' => 'Dosen']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('accounts.data', 1)
            ->where('accounts.data.0.nama_sdm', 'Budi Santoso'));
});

it('never sends the credentials to the page', function () {
    actingAs($this->admin)->get(route('sister-accounts.index'))
        ->assertOk()
        ->assertDontSee('secret')
        ->assertDontSee('pengguna-1');
});

it('downloads the employees from SISTER with a bearer token', function () {
    fakeSister([
        sisterEmployee(),
        sisterEmployee(['id_sdm' => 'sdm-2', 'nama_sdm' => 'Siti Aminah', 'nidn' => null, 'jenis_sdm' => 'Tenaga Kependidikan']),
    ]);

    actingAs($this->admin)->post(route('sister-accounts.sync'))
        ->assertRedirect()
        ->assertInertiaFlash('toast.type', 'success');

    Http::assertSent(fn (Request $request) => $request->url() === SISTER_URL.'/authorize'
        && $request->method() === 'POST'
        && $request->data() === ['username' => 'operator', 'password' => 'secret', 'id_pengguna' => 'pengguna-1']);
    Http::assertSent(fn (Request $request) => $request->url() === SISTER_URL.'/referensi/sdm'
        && $request->method() === 'GET'
        && $request->hasHeader('Authorization', 'Bearer sister-token'));

    expect(SisterAccount::count())->toBe(2);

    $budi = SisterAccount::where('id_sdm', 'sdm-1')->sole();
    expect($budi->source)->toBe('SISTER')
        ->and($budi->nama_sdm)->toBe('Budi Santoso')
        ->and($budi->nip)->toBe('198001012005011001')
        ->and($budi->nuptk)->toBeNull()
        ->and($budi->jenis_sdm)->toBe('Dosen');
});

it('updates employees already downloaded instead of duplicating them', function () {
    $existing = SisterAccount::factory()->create(['id_sdm' => 'sdm-1', 'nama_sdm' => 'Old Name', 'nama_status_aktif' => 'Aktif']);
    $other = SisterAccount::factory()->create(['id_sdm' => 'sdm-9']);

    fakeSister([
        sisterEmployee(['nama_sdm' => 'New Name', 'nama_status_aktif' => 'Tidak Aktif']),
        sisterEmployee(['id_sdm' => 'sdm-2']),
    ]);

    actingAs($this->admin)->post(route('sister-accounts.sync'))
        ->assertInertiaFlash('toast.message', 'Downloaded 2 employees from SISTER: 1 added, 1 updated.');

    expect(SisterAccount::count())->toBe(3)
        ->and($existing->fresh()->id)->toBe($existing->id)
        ->and($existing->fresh()->nama_sdm)->toBe('New Name')
        ->and($existing->fresh()->nama_status_aktif)->toBe('Tidak Aktif')
        ->and($other->fresh())->not->toBeNull();
});

it('shows an error when SISTER rejects the credentials', function () {
    Http::fake([
        SISTER_URL.'/authorize' => Http::response(['message' => 'Unauthorized'], 401),
    ]);

    actingAs($this->admin)->post(route('sister-accounts.sync'))
        ->assertRedirect()
        ->assertInertiaFlash('toast.type', 'error')
        ->assertInertiaFlash('toast.message', 'SISTER rejected the request (HTTP 401).');

    Http::assertSentCount(1);
    expect(SisterAccount::count())->toBe(0);

    Log::shouldHaveReceived('warning')->with('SISTER request failed', Mockery::on(fn (array $context) => $context['status'] === 401));
});

it('shows an error when SISTER cannot be reached', function () {
    Http::fake([SISTER_URL.'/*' => Http::failedConnection()]);

    actingAs($this->admin)->post(route('sister-accounts.sync'))
        ->assertInertiaFlash('toast.type', 'error')
        ->assertInertiaFlash('toast.message', 'Could not connect to SISTER. Try again later.');
});

it('does not call SISTER when the credentials are not set', function () {
    config(['services.sister.password' => null]);

    actingAs($this->admin)->get(route('sister-accounts.index'))
        ->assertInertia(fn (Assert $page) => $page->where('isConfigured', false));

    actingAs($this->admin)->post(route('sister-accounts.sync'))
        ->assertInertiaFlash('toast.type', 'error');

    Http::assertNothingSent();
});

it('takes the token for the employee download from SisterToken', function () {
    Cache::put(SisterToken::cacheKey(SISTER_URL), Crypt::encryptString('stored-token'), 3600);
    Http::fake([SISTER_URL.'/referensi/sdm' => Http::response([sisterEmployee()])]);

    actingAs($this->admin)->post(route('sister-accounts.sync'))
        ->assertInertiaFlash('toast.type', 'success');

    // The stored token is reused: no POST /authorize.
    Http::assertSentCount(1);
    Http::assertSent(fn (Request $request) => $request->url() === SISTER_URL.'/referensi/sdm'
        && $request->hasHeader('Authorization', 'Bearer stored-token'));
    expect(SisterAccount::count())->toBe(1);
});

it('asks SisterToken for a new token when SISTER rejects the stored one', function () {
    Cache::put(SisterToken::cacheKey(SISTER_URL), Crypt::encryptString('revoked-token'), 3600);
    Http::fake([
        SISTER_URL.'/authorize' => Http::response(['token' => 'fresh-token']),
        SISTER_URL.'/referensi/sdm' => fn (Request $request) => $request->hasHeader('Authorization', 'Bearer fresh-token')
            ? Http::response([sisterEmployee()])
            : Http::response(['message' => 'Unauthorized'], 401),
    ]);

    actingAs($this->admin)->post(route('sister-accounts.sync'))
        ->assertInertiaFlash('toast.type', 'success');

    Http::assertSentCount(3);
    expect(Crypt::decryptString(Cache::get(SisterToken::cacheKey(SISTER_URL))))->toBe('fresh-token');
});
