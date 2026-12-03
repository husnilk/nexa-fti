<?php

use App\Actions\BuildOvertimeRecap;
use App\Exports\OvertimeReportExport;
use App\Models\Employee;
use App\Models\Holiday;
use App\Models\OvertimeRequest;
use App\Models\OvertimeRequestMember;
use App\Models\Permission;
use App\Models\User;
use Maatwebsite\Excel\Excel as ExcelFormat;
use Maatwebsite\Excel\Facades\Excel;
use PhpOffice\PhpSpreadsheet\IOFactory;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
    Permission::findOrCreate('overtime.view', 'web');
    Permission::findOrCreate('overtime.manage', 'web');

    $this->manager = User::factory()->create();
    $this->manager->givePermissionTo('overtime.manage');
});

/** A member's overtime on the given date in a request with the given status. */
function overtimeOn(Employee $employee, string $date, float $plannedHours, ?float $actualHours = null, string $status = 'completed'): OvertimeRequestMember
{
    return OvertimeRequestMember::factory()->create([
        'overtime_request_id' => OvertimeRequest::factory()->create(['request_date' => $date, 'status' => $status])->id,
        'employee_id' => $employee->id,
        'planned_hours' => $plannedHours,
        'actual_hours' => $actualHours,
    ]);
}

test('the overtime report needs overtime.manage', function () {
    $viewer = User::factory()->create();
    $viewer->givePermissionTo('overtime.view');

    actingAs($viewer)->get(route('overtime-reports.index'))->assertForbidden();
    actingAs($viewer)->get(route('overtime-reports.export'))->assertForbidden();
    actingAs($this->manager)->get(route('overtime-reports.index'))->assertOk();
});

test('recaps each employee\'s completed overtime by actual hours, split into working days and days off', function () {
    Holiday::factory()->create(['date' => '2026-11-10', 'name' => 'Hari Pahlawan']);
    $siti = Employee::factory()->create(['name' => 'Siti']);
    $budi = Employee::factory()->create(['name' => 'Budi']);
    $andi = Employee::factory()->create(['name' => 'Andi']);

    overtimeOn($siti, '2026-11-03', 4, 3.5);                     // Tuesday
    overtimeOn($siti, '2026-11-05', 4, 4);                       // Thursday
    overtimeOn($siti, '2026-11-05', 2, 2);                       // Thursday again: another request, same day
    overtimeOn($siti, '2026-11-07', 8, 7);                       // Saturday
    overtimeOn($siti, '2026-11-10', 6, 6);                       // Tuesday, a holiday
    overtimeOn($budi, '2026-11-04', 4, 3);
    overtimeOn($budi, '2026-11-12', 4, 4, 'approved');           // not completed yet
    overtimeOn($budi, '2026-12-01', 4, 4);                       // another month
    overtimeOn($andi, '2026-11-13', 4, 4, 'approved');           // only uncompleted overtime

    actingAs($this->manager)
        ->get(route('overtime-reports.index', ['year' => 2026, 'month' => 11]))
        ->assertInertia(fn ($page) => $page
            ->component('overtime-reports/index')
            ->where('filters', ['year' => 2026, 'month' => 11])
            ->has('report', 2)
            ->where('report.0.name', 'Budi')
            ->where('report.0.request_count', 1)
            ->where('report.0.workday_days', 1)
            ->where('report.0.workday_hours', 3)
            ->where('report.0.day_off_days', 0)
            ->where('report.0.day_off_hours', 0)
            ->where('report.1.name', 'Siti')
            ->where('report.1.request_count', 5)
            ->where('report.1.workday_days', 2)
            ->where('report.1.workday_hours', 9.5)
            ->where('report.1.day_off_days', 2)
            ->where('report.1.day_off_hours', 13));
});

test('falls back to the current month for an invalid period', function () {
    $this->travelTo('2026-12-03');

    actingAs($this->manager)
        ->get(route('overtime-reports.index', ['year' => 'abc', 'month' => 13]))
        ->assertInertia(fn ($page) => $page
            ->where('filters', ['year' => 2026, 'month' => 12])
            ->where('years', [2026]));
});

test('downloads the month\'s recap and the overtime behind it as an Excel workbook', function () {
    Excel::fake();
    $siti = Employee::factory()->create(['name' => 'Siti', 'emp_number' => '0012']);
    overtimeOn($siti, '2026-11-03', 4, 3.5);                     // Tuesday
    overtimeOn($siti, '2026-11-07', 8, 7);                       // Saturday
    overtimeOn($siti, '2026-11-12', 4, 4, 'approved');           // not completed yet

    actingAs($this->manager)
        ->get(route('overtime-reports.export', ['year' => 2026, 'month' => 11]))
        ->assertOk();

    Excel::assertDownloaded('overtime-report-2026-11.xlsx', function (OvertimeReportExport $export): bool {
        [$recap, $details] = $export->sheets();
        $rows = $recap->array();

        return array_slice($rows, 4) === [
            [1, 'Siti', '0012', 2, 1, 3.5, 1, 7.0, 10.5],
            ['Total', null, null, 2, 1, 3.5, 1, 7.0, 10.5],
        ] && array_column($details->array(), 9) === [3.5, 7.0];
    });
});

test('the workbook groups days and hours under each day type and lists the entries', function () {
    $siti = Employee::factory()->create(['name' => 'Siti', 'emp_number' => '0012']);
    overtimeOn($siti, '2026-11-07', 8, 7);                       // Saturday

    $recap = app(BuildOvertimeRecap::class);
    $file = tempnam(sys_get_temp_dir(), 'overtime').'.xlsx';
    file_put_contents($file, Excel::raw(new OvertimeReportExport($recap->recap(2026, 11), $recap->entries(2026, 11), 'November 2026'), ExcelFormat::XLSX));

    $workbook = IOFactory::load($file);
    unlink($file);
    $recapSheet = $workbook->getSheet(0);
    $detailSheet = $workbook->getSheet(1);

    expect($recapSheet->getCell('A1')->getValue())->toBe('Overtime Recap — November 2026')
        ->and($recapSheet->getCell('E3')->getValue())->toBe('Working Day')
        ->and($recapSheet->getCell('G3')->getValue())->toBe('Weekend/Holiday')
        ->and($recapSheet->getMergeCells())->toHaveKeys(['E3:F3', 'G3:H3'])
        ->and($recapSheet->rangeToArray('B5:I5')[0])->toEqual(['Siti', '0012', 1, 0, 0, 1, 7, 7])
        ->and($detailSheet->rangeToArray('A2:E2')[0])->toEqual(['2026-11-07', 'Weekend/Holiday', 'Siti', '0012', OvertimeRequestMember::first()->overtimeRequest->request_number]);
});
