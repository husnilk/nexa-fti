<?php

namespace App\Exports\Overtime;

use App\Models\OvertimeRequestMember;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithFreezePane;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\DefaultValueBinder;
use PhpOffice\PhpSpreadsheet\Cell\Cell;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * The detail sheet: every completed overtime a member worked in the month,
 * one row each, with the hours they reported.
 */
class OvertimeDetailSheet extends DefaultValueBinder implements FromArray, WithColumnWidths, WithCustomValueBinder, WithFreezePane, WithHeadings, WithStyles, WithTitle
{
    /**
     * @param  Collection<int, array{member: OvertimeRequestMember, date: string, is_day_off: bool, hours: float}>  $entries
     */
    public function __construct(private Collection $entries) {}

    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            __('Date'),
            __('Day Type'),
            __('Employee'),
            __('Employee Number'),
            __('Request Number'),
            __('Title'),
            __('Role'),
            __('Actual Start'),
            __('Actual End'),
            __('Actual Hours'),
            __('Activity'),
            __('Outcome'),
        ];
    }

    /**
     * @return list<list<mixed>>
     */
    public function array(): array
    {
        return $this->entries
            ->map(function (array $entry): array {
                $member = $entry['member'];

                return [
                    $entry['date'],
                    $entry['is_day_off'] ? __('Weekend/Holiday') : __('Working Day'),
                    $member->employee->name,
                    $member->employee->emp_number,
                    $member->overtimeRequest->request_number,
                    $member->overtimeRequest->title,
                    $member->role,
                    $this->time($member->actual_start_time),
                    $this->time($member->actual_end_time),
                    $entry['hours'],
                    $member->activity,
                    $member->outcome,
                ];
            })
            ->values()
            ->all();
    }

    public function title(): string
    {
        return __('Details');
    }

    public function freezePane(): string
    {
        return 'D2';
    }

    /**
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        return ['A' => 12, 'B' => 16, 'C' => 30, 'D' => 22, 'E' => 20, 'F' => 32, 'G' => 18, 'H' => 17, 'I' => 17, 'J' => 12, 'K' => 40, 'L' => 40];
    }

    /**
     * @return array<int|string, array<string, mixed>>
     */
    public function styles(Worksheet $sheet): array
    {
        return [
            1 => [
                'font' => ['bold' => true],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'E5E7EB']],
            ],
        ];
    }

    /** Text stays text, so employee and request numbers keep their exact form. */
    public function bindValue(Cell $cell, mixed $value): bool
    {
        if (is_string($value)) {
            $cell->setValueExplicit($value, DataType::TYPE_STRING);

            return true;
        }

        return parent::bindValue($cell, $value);
    }

    private function time(mixed $value): ?string
    {
        return $value ? CarbonImmutable::parse($value)->format('Y-m-d H:i') : null;
    }
}
