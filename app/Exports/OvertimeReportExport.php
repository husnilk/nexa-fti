<?php

namespace App\Exports;

use App\Exports\Overtime\OvertimeDetailSheet;
use App\Exports\Overtime\OvertimeRecapSheet;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\Export;
use Maatwebsite\Excel\Concerns\WithMultipleSheets;

/**
 * The monthly overtime report as a workbook: the recap per employee, and the
 * completed overtime entries it adds up.
 */
class OvertimeReportExport implements Export, WithMultipleSheets
{
    /**
     * @param  Collection<int, array<string, mixed>>  $recap  rows from BuildOvertimeRecap::recap()
     * @param  Collection<int, array<string, mixed>>  $entries  rows from BuildOvertimeRecap::entries()
     */
    public function __construct(
        private Collection $recap,
        private Collection $entries,
        private string $period,
    ) {}

    /**
     * @return array<int, object>
     */
    public function sheets(): array
    {
        return [
            new OvertimeRecapSheet($this->recap, $this->period),
            new OvertimeDetailSheet($this->entries),
        ];
    }
}
