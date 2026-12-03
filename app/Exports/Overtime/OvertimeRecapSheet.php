<?php

namespace App\Exports\Overtime;

use Illuminate\Support\Collection;
use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithEvents;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\DefaultValueBinder;
use Maatwebsite\Excel\Events\AfterSheet;
use PhpOffice\PhpSpreadsheet\Cell\Cell;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;

/**
 * The recap sheet: a title row, a two-row header grouping days and hours
 * under working day and weekend/holiday, one row per employee and a total.
 */
class OvertimeRecapSheet extends DefaultValueBinder implements FromArray, WithColumnWidths, WithCustomValueBinder, WithEvents, WithTitle
{
    /** Rows above the first employee: the title, a blank row and the two header rows. */
    private const HEADER_ROWS = 4;

    /**
     * @param  Collection<int, array<string, mixed>>  $recap
     */
    public function __construct(
        private Collection $recap,
        private string $period,
    ) {}

    /**
     * @return list<list<mixed>>
     */
    public function array(): array
    {
        $rows = [
            [__('Overtime Recap — :period', ['period' => $this->period])],
            [null],
            [__('No.'), __('Employee'), __('Employee Number'), __('Requests'), __('Working Day'), null, __('Weekend/Holiday'), null, __('Total Hours')],
            [null, null, null, null, __('Days'), __('Hours'), __('Days'), __('Hours'), null],
        ];

        foreach ($this->recap->values() as $index => $row) {
            $rows[] = [
                $index + 1,
                $row['name'],
                $row['emp_number'],
                $row['request_count'],
                $row['workday_days'],
                $row['workday_hours'],
                $row['day_off_days'],
                $row['day_off_hours'],
                round($row['workday_hours'] + $row['day_off_hours'], 2),
            ];
        }

        $rows[] = [
            __('Total'),
            null,
            null,
            $this->recap->sum('request_count'),
            $this->recap->sum('workday_days'),
            round($this->recap->sum('workday_hours'), 2),
            $this->recap->sum('day_off_days'),
            round($this->recap->sum('day_off_hours'), 2),
            round($this->recap->sum('workday_hours') + $this->recap->sum('day_off_hours'), 2),
        ];

        return $rows;
    }

    public function title(): string
    {
        return __('Recap');
    }

    /**
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        return ['A' => 6, 'B' => 34, 'C' => 22, 'D' => 11, 'E' => 10, 'F' => 10, 'G' => 10, 'H' => 10, 'I' => 13];
    }

    /**
     * @return array<class-string, callable>
     */
    public function registerEvents(): array
    {
        return [
            AfterSheet::class => function (AfterSheet $event): void {
                $sheet = $event->sheet->getDelegate();
                $lastRow = self::HEADER_ROWS + $this->recap->count() + 1;

                $sheet->mergeCells('A1:I1');
                $sheet->getStyle('A1')->getFont()->setBold(true)->setSize(14);

                foreach (['A3:A4', 'B3:B4', 'C3:C4', 'D3:D4', 'E3:F3', 'G3:H3', 'I3:I4', "A{$lastRow}:C{$lastRow}"] as $range) {
                    $sheet->mergeCells($range);
                }

                $sheet->getStyle('A3:I4')->applyFromArray([
                    'font' => ['bold' => true],
                    'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'E5E7EB']],
                    'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER, 'wrapText' => true],
                ]);
                $sheet->getStyle("A{$lastRow}:I{$lastRow}")->applyFromArray([
                    'font' => ['bold' => true],
                    'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'F3F4F6']],
                ]);
                $sheet->getStyle("A3:I{$lastRow}")->getBorders()->getAllBorders()->setBorderStyle(Border::BORDER_THIN);
                $sheet->getStyle('F5:F'.$lastRow)->getNumberFormat()->setFormatCode('0.##');
                $sheet->getStyle('H5:I'.$lastRow)->getNumberFormat()->setFormatCode('0.##');
                $sheet->freezePane('C5');
            },
        ];
    }

    /** Employee numbers stay text, so Excel neither rounds them nor drops leading zeros. */
    public function bindValue(Cell $cell, mixed $value): bool
    {
        if (is_string($value)) {
            $cell->setValueExplicit($value, DataType::TYPE_STRING);

            return true;
        }

        return parent::bindValue($cell, $value);
    }
}
