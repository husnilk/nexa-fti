<?php

use App\Exports\CommunityServiceExport;
use App\Models\CommunityService;
use App\Models\CommunityServiceMember;
use App\Models\Permission;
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

    Permission::findOrCreate('community_service.view', 'web');
    Permission::findOrCreate('community_service.manage', 'web');
    Permission::findOrCreate('community_service.manage', 'web');
    Permission::findOrCreate('community_service.manage', 'web');
});

test('user without community_service permission cannot view community service index', function () {
    $this->actingAs($this->user)
        ->get(route('community-services.index'))
        ->assertForbidden();
});

test('user with community_service permission can view community service index', function () {
    $this->user->givePermissionTo('community_service.view');

    $this->actingAs($this->user)
        ->get(route('community-services.index'))
        ->assertSuccessful();
});

test('user can create community service', function () {
    $this->user->givePermissionTo('community_service.manage');

    $this->actingAs($this->user)
        ->from(route('community-services.index'))
        ->postJson(route('community-services.store'), [
            'title' => 'New Community Service Project',
            'location' => 'City Center',
            'start_date' => now()->toDateString(),
            'status' => 'proposed',
        ])
        ->assertRedirect(route('community-services.index'));

    $this->assertDatabaseHas('community_services', [
        'title' => 'New Community Service Project',
        'location' => 'City Center',
    ]);
});

test('user can add member to community service', function () {
    $this->user->givePermissionTo('community_service.manage');
    $service = CommunityService::factory()->create();
    $memberUser = User::factory()->create();

    $this->actingAs($this->user)
        ->postJson(route('community-service-members.store'), [
            'community_service_id' => $service->id,
            'user_id' => $memberUser->id,
            'role' => 'Volunteer',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('community_service_members', [
        'community_service_id' => $service->id,
        'user_id' => $memberUser->id,
        'role' => 'Volunteer',
    ]);
});

test('community service index filters by search and status', function () {
    $this->user->givePermissionTo('community_service.view');
    CommunityService::factory()->create(['title' => 'Coding Class', 'location' => 'Nagari Koto Baru', 'status' => 'ongoing']);
    CommunityService::factory()->create(['title' => 'Coding Camp', 'location' => 'Padang', 'status' => 'completed']);

    $this->actingAs($this->user)
        ->get(route('community-services.index', ['search' => 'koto baru', 'status' => 'ongoing']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('community-service/index')
            ->has('communityServices.data', 1)
            ->where('communityServices.data.0.title', 'Coding Class')
            ->where('summary.total', 2));
});

test('a person cannot be added to the same community service twice', function () {
    $this->user->givePermissionTo('community_service.manage');
    $member = CommunityServiceMember::factory()->create();

    $this->actingAs($this->user)
        ->post(route('community-service-members.store'), [
            'community_service_id' => $member->community_service_id,
            'user_id' => $member->user_id,
        ])
        ->assertSessionHasErrors('user_id');

    expect(CommunityServiceMember::where('community_service_id', $member->community_service_id)->count())->toBe(1);
});

test('user without community_service.view cannot download community services as Excel', function () {
    $this->actingAs($this->user)
        ->get(route('community-services.export'))
        ->assertForbidden();
});

test('all community services or filtered community services can be downloaded as an Excel sheet', function () {
    Excel::fake();
    travelTo('2026-12-02 10:00:00');
    $this->user->givePermissionTo('community_service.view');

    CommunityService::factory()->create([
        'title' => 'Digital Literacy Workshop',
        'location' => 'Payakumbuh',
        'funding_source' => 'LPPM',
        'start_date' => '2025-05-01',
        'status' => 'ongoing',
    ]);
    CommunityService::factory()->create([
        'title' => 'Village Website Training',
        'location' => 'Bukittinggi',
        'funding_source' => 'DRTPM',
        'start_date' => '2026-06-01',
        'status' => 'ongoing',
    ]);
    CommunityService::factory()->create([
        'title' => 'School Network Clinic',
        'location' => 'Padang',
        'funding_source' => 'Internal',
        'start_date' => '2024-03-10',
        'status' => 'completed',
    ]);

    $this->actingAs($this->user)
        ->get(route('community-services.export'))
        ->assertOk();

    Excel::assertDownloaded(
        'community-service-2026-12-02.xlsx',
        fn (CommunityServiceExport $export) => $export->query()->pluck('title')->all() === [
            'Village Website Training',
            'Digital Literacy Workshop',
            'School Network Clinic',
        ],
    );

    $this->actingAs($this->user)
        ->get(route('community-services.export', ['search' => 'Payakumbuh', 'status' => 'ongoing']))
        ->assertOk();

    Excel::assertDownloaded(
        'community-service-2026-12-02.xlsx',
        fn (CommunityServiceExport $export) => $export->query()->pluck('title')->all() === [
            'Digital Literacy Workshop',
        ],
    );
});

test('community service Excel sheet maps fields and team members', function () {
    $lead = User::factory()->create(['name' => 'Budi Santoso']);
    $member = User::factory()->create(['name' => 'Siti Aminah']);

    $service = CommunityService::factory()->create([
        'title' => 'Coding Bootcamp Nagari',
        'description' => 'Web basics for youth.',
        'location' => 'Solok',
        'start_date' => '2026-02-01',
        'end_date' => '2026-04-30',
        'funding_source' => 'LPPM',
        'status' => 'completed',
    ]);

    CommunityServiceMember::factory()->create([
        'community_service_id' => $service->id,
        'user_id' => $lead->id,
        'role' => 'Ketua',
    ]);
    CommunityServiceMember::factory()->create([
        'community_service_id' => $service->id,
        'user_id' => $member->id,
        'role' => 'Anggota',
    ]);

    $raw = Excel::raw(
        new CommunityServiceExport(CommunityService::query()->orderByDesc('start_date')),
        ExcelFormat::XLSX,
    );

    $tempFile = tempnam(sys_get_temp_dir(), 'cs-export-');
    file_put_contents($tempFile, $raw);

    try {
        $spreadsheet = IOFactory::load($tempFile);
        $sheet = $spreadsheet->getActiveSheet();

        expect($sheet->getTitle())->toBe('Community Service')
            ->and($sheet->rangeToArray('A1:H1')[0])->toBe([
                'Title',
                'Status',
                'Start Date',
                'End Date',
                'Location',
                'Funding Source',
                'Members',
                'Description',
            ])
            ->and($sheet->rangeToArray('A2:H2', null, true, false)[0])->toBe([
                'Coding Bootcamp Nagari',
                'Completed',
                '2026-02-01',
                '2026-04-30',
                'Solok',
                'LPPM',
                'Budi Santoso (Ketua); Siti Aminah (Anggota)',
                'Web basics for youth.',
            ])
            ->and($sheet->getCell('A2')->getDataType())->toBe(DataType::TYPE_STRING);
    } finally {
        @unlink($tempFile);
    }
});
