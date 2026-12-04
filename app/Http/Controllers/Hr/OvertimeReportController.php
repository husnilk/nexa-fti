<?php

namespace App\Http\Controllers\Hr;

use App\Actions\BuildOvertimeRecap;
use App\Exports\OvertimeReportExport;
use App\Http\Controllers\Controller;
use App\Models\OvertimeRequest;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/**
 * The monthly overtime recap: how many days and hours each employee worked
 * overtime in a month, split into working days and days off (weekends and
 * holidays). Only completed overtime counts, by the actual hours reported.
 */
class OvertimeReportController extends Controller
{
    public function __construct(private BuildOvertimeRecap $recap)
    {
        $this->middleware('permission:overtime.manage');
    }

    public function index(Request $request): Response
    {
        [$year, $month] = $this->period($request);

        return Inertia::render('overtime-reports/index', [
            'report' => $this->recap->recap($year, $month),
            'years' => $this->years($year),
            'filters' => ['year' => $year, 'month' => $month],
        ]);
    }

    /** The chosen month's recap and the overtime behind it as an Excel workbook. */
    public function export(Request $request): BinaryFileResponse
    {
        [$year, $month] = $this->period($request);
        $period = CarbonImmutable::create($year, $month, 1)->locale(app()->getLocale())->translatedFormat('F Y');

        return Excel::download(
            new OvertimeReportExport($this->recap->recap($year, $month), $this->recap->entries($year, $month), $period),
            sprintf('%s-%04d-%02d.xlsx', str(__('Overtime Report'))->slug(), $year, $month),
        );
    }

    /**
     * The year and month asked for, or the current ones when missing or invalid.
     *
     * @return array{0: int, 1: int}
     */
    private function period(Request $request): array
    {
        return [
            $this->integerBetween($request->query('year'), 2000, 2100) ?? (int) now()->year,
            $this->integerBetween($request->query('month'), 1, 12) ?? (int) now()->month,
        ];
    }

    /**
     * The years the year filter offers: from the first overtime on record to
     * the current year, and the chosen year if it falls outside them.
     *
     * @return list<int>
     */
    private function years(int $selectedYear): array
    {
        $currentYear = (int) now()->year;
        $firstDate = OvertimeRequest::query()->min('request_date');
        $firstYear = $firstDate ? min((int) CarbonImmutable::parse($firstDate)->year, $currentYear) : $currentYear;

        return array_values(range(max($currentYear, $selectedYear), min($firstYear, $selectedYear)));
    }

    private function integerBetween(mixed $value, int $min, int $max): ?int
    {
        $integer = filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => $min, 'max_range' => $max]]);

        return $integer === false ? null : $integer;
    }
}
