<?php

use App\Exports\ResearchExport;
use App\Models\Permission;
use App\Models\Publication;
use App\Models\Research;
use App\Models\ResearchMember;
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

    // Create research permissions
    Permission::findOrCreate('research.view', 'web');
    Permission::findOrCreate('research.manage', 'web');
    Permission::findOrCreate('research.manage', 'web');
    Permission::findOrCreate('research.manage', 'web');
});

test('user without research permission cannot view research index', function () {
    $this->actingAs($this->user)
        ->get(route('research.index'))
        ->assertForbidden();
});

test('user with research permission can view research index', function () {
    $this->user->givePermissionTo('research.view');

    $this->actingAs($this->user)
        ->get(route('research.index'))
        ->assertSuccessful();
});

test('user can create research', function () {
    $this->user->givePermissionTo('research.manage');

    $this->actingAs($this->user)
        ->from(route('research.index'))
        ->postJson(route('research.store'), [
            'title' => 'New Research Project',
            'start_date' => now()->toDateString(),
            'status' => 'proposed',
        ])
        ->assertRedirect(route('research.index'));

    $this->assertDatabaseHas('research', [
        'title' => 'New Research Project',
    ]);
});

test('user can add member to research', function () {
    $this->user->givePermissionTo('research.manage');
    $research = Research::factory()->create();
    $memberUser = User::factory()->create();

    $this->actingAs($this->user)
        ->postJson(route('research-members.store'), [
            'research_id' => $research->id,
            'user_id' => $memberUser->id,
            'role' => 'Researcher',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('research_members', [
        'research_id' => $research->id,
        'user_id' => $memberUser->id,
        'role' => 'Researcher',
    ]);
});

test('research index filters by search and status and counts every project by status', function () {
    $this->user->givePermissionTo('research.view');
    Research::factory()->create(['title' => 'Deep Learning for Batik', 'status' => 'ongoing']);
    Research::factory()->create(['title' => 'Deep Learning for Songket', 'status' => 'completed']);
    Research::factory()->create(['title' => 'Village Broadband', 'status' => 'ongoing']);

    $this->actingAs($this->user)
        ->get(route('research.index', ['search' => 'deep learning', 'status' => 'ongoing']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('research/index')
            ->has('research.data', 1)
            ->where('research.data.0.title', 'Deep Learning for Batik')
            ->where('summary.total', 3)
            ->where('summary.ongoing', 2)
            ->where('summary.completed', 1));
});

test('research end date cannot be before its start date', function () {
    $this->user->givePermissionTo('research.manage');

    $this->actingAs($this->user)
        ->post(route('research.store'), [
            'title' => 'Backwards Project',
            'start_date' => '2026-05-01',
            'end_date' => '2026-04-01',
            'status' => 'proposed',
        ])
        ->assertSessionHasErrors('end_date');

    $this->assertDatabaseMissing('research', ['title' => 'Backwards Project']);
});

test('research with publications cannot be deleted', function () {
    $this->user->givePermissionTo('research.manage');
    $research = Research::factory()->create();
    Publication::factory()->create(['research_id' => $research->id]);

    $this->actingAs($this->user)
        ->from(route('research.show', $research))
        ->delete(route('research.destroy', $research))
        ->assertRedirect(route('research.show', $research));

    $this->assertModelExists($research);
});

test('research without publications is deleted with its members', function () {
    $this->user->givePermissionTo('research.manage');
    $research = Research::factory()->create();
    $member = ResearchMember::factory()->create(['research_id' => $research->id]);

    $this->actingAs($this->user)
        ->delete(route('research.destroy', $research))
        ->assertRedirect(route('research.index'));

    $this->assertModelMissing($research);
    $this->assertModelMissing($member);
});

test('a person cannot be added to the same research twice', function () {
    $this->user->givePermissionTo('research.manage');
    $member = ResearchMember::factory()->create();

    $this->actingAs($this->user)
        ->post(route('research-members.store'), [
            'research_id' => $member->research_id,
            'user_id' => $member->user_id,
            'role' => 'Assistant',
        ])
        ->assertSessionHasErrors('user_id');

    expect(ResearchMember::where('research_id', $member->research_id)->count())->toBe(1);
});

test('updating a research member changes only the role', function () {
    $this->user->givePermissionTo('research.manage');
    $member = ResearchMember::factory()->create(['role' => 'Assistant']);
    $otherUser = User::factory()->create();

    $this->actingAs($this->user)
        ->patch(route('research-members.update', $member), [
            'user_id' => $otherUser->id,
            'role' => 'Lead Researcher',
        ])
        ->assertSessionHasNoErrors();

    $member->refresh();
    expect($member->role)->toBe('Lead Researcher')
        ->and($member->user_id)->not->toBe($otherUser->id);
});

test('research detail lists the publications that came from it', function () {
    $this->user->givePermissionTo('research.view');
    $research = Research::factory()->create();
    Publication::factory()->create(['research_id' => $research->id, 'title' => 'Linked Paper']);

    $this->actingAs($this->user)
        ->get(route('research.show', $research))
        ->assertInertia(fn (Assert $page) => $page
            ->component('research/show')
            ->has('research.publications', 1)
            ->where('research.publications.0.title', 'Linked Paper')
            ->has('people'));
});

test('user without research.view cannot download research as Excel', function () {
    $this->actingAs($this->user)
        ->get(route('research.export'))
        ->assertForbidden();
});

test('all research or filtered research can be downloaded as an Excel sheet', function () {
    Excel::fake();
    travelTo('2026-12-02 10:00:00');
    $this->user->givePermissionTo('research.view');

    Research::factory()->create([
        'title' => 'Older AI Grant',
        'funding_source' => 'DRTPM',
        'start_date' => '2025-02-01',
        'status' => 'ongoing',
    ]);
    Research::factory()->create([
        'title' => 'Newer AI Grant',
        'funding_source' => 'LPPM',
        'start_date' => '2026-03-01',
        'status' => 'ongoing',
    ]);
    Research::factory()->create([
        'title' => 'Completed Network Study',
        'funding_source' => 'Internal',
        'start_date' => '2024-01-15',
        'status' => 'completed',
    ]);

    $this->actingAs($this->user)
        ->get(route('research.export'))
        ->assertOk();

    Excel::assertDownloaded(
        'research-2026-12-02.xlsx',
        fn (ResearchExport $export) => $export->query()->pluck('title')->all() === [
            'Newer AI Grant',
            'Older AI Grant',
            'Completed Network Study',
        ],
    );

    $this->actingAs($this->user)
        ->get(route('research.export', ['search' => 'DRTPM', 'status' => 'ongoing']))
        ->assertOk();

    Excel::assertDownloaded(
        'research-2026-12-02.xlsx',
        fn (ResearchExport $export) => $export->query()->pluck('title')->all() === [
            'Older AI Grant',
        ],
    );
});

test('research Excel sheet maps members, publications, and numeric budgets', function () {
    $lead = User::factory()->create(['name' => 'Budi Santoso']);
    $member = User::factory()->create(['name' => 'Siti Aminah']);

    $research = Research::factory()->create([
        'title' => 'Smart Campus IoT',
        'description' => 'Campus sensor network.',
        'start_date' => '2026-01-10',
        'end_date' => '2026-11-30',
        'funding_source' => 'DRTPM',
        'budget' => 75000000.50,
        'status' => 'ongoing',
    ]);

    ResearchMember::factory()->create([
        'research_id' => $research->id,
        'user_id' => $lead->id,
        'role' => 'Ketua',
    ]);
    ResearchMember::factory()->create([
        'research_id' => $research->id,
        'user_id' => $member->id,
        'role' => 'Anggota',
    ]);
    Publication::factory()->count(2)->create(['research_id' => $research->id]);

    $raw = Excel::raw(
        new ResearchExport(Research::query()->orderByDesc('start_date')),
        ExcelFormat::XLSX,
    );

    $tempFile = tempnam(sys_get_temp_dir(), 'research-export-');
    file_put_contents($tempFile, $raw);

    try {
        $spreadsheet = IOFactory::load($tempFile);
        $sheet = $spreadsheet->getActiveSheet();

        expect($sheet->getTitle())->toBe('Research')
            ->and($sheet->rangeToArray('A1:I1')[0])->toBe([
                'Title',
                'Status',
                'Start Date',
                'End Date',
                'Funding Source',
                'Budget',
                'Members',
                'Publications',
                'Description',
            ])
            ->and($sheet->rangeToArray('A2:I2', null, true, false)[0])->toBe([
                'Smart Campus IoT',
                'Ongoing',
                '2026-01-10',
                '2026-11-30',
                'DRTPM',
                75000000.5,
                'Budi Santoso (Ketua); Siti Aminah (Anggota)',
                2,
                'Campus sensor network.',
            ])
            ->and($sheet->getCell('F2')->getFormattedValue())->toBe('75,000,000.50')
            ->and($sheet->getCell('A2')->getDataType())->toBe(DataType::TYPE_STRING)
            ->and($sheet->getCell('F2')->getDataType())->toBe(DataType::TYPE_NUMERIC)
            ->and($sheet->getCell('H2')->getDataType())->toBe(DataType::TYPE_NUMERIC);
    } finally {
        @unlink($tempFile);
    }
});
