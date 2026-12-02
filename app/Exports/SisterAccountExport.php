<?php

namespace App\Exports;

use App\Models\SisterAccount;
use Illuminate\Database\Eloquent\Builder;
use Maatwebsite\Excel\Concerns\FromQuery;
use Maatwebsite\Excel\Concerns\WithColumnWidths;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithFreezePane;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithMapping;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use Maatwebsite\Excel\DefaultValueBinder;
use PhpOffice\PhpSpreadsheet\Cell\Cell;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * Downloaded SISTER accounts (SDM) as an Excel sheet, one row each.
 */
class SisterAccountExport extends DefaultValueBinder implements FromQuery, WithColumnWidths, WithCustomValueBinder, WithFreezePane, WithHeadings, WithMapping, WithStyles, WithTitle
{
    /**
     * @param  Builder<SisterAccount>  $accounts  the SISTER accounts to list, already scoped and filtered
     */
    public function __construct(
        private Builder $accounts,
    ) {}

    /**
     * @return Builder<SisterAccount>
     */
    public function query(): Builder
    {
        return $this->accounts;
    }

    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            __('ID SDM'),
            __('Name'),
            __('NIP'),
            __('NIDN'),
            __('NUPTK'),
            __('SDM Type'),
            __('Employee Status'),
            __('Active Status'),
        ];
    }

    /**
     * @param  SisterAccount  $account
     * @return list<string|null>
     */
    public function map($account): array
    {
        return [
            $account->id_sdm,
            $account->nama_sdm,
            $account->nip,
            $account->nidn,
            $account->nuptk,
            $account->jenis_sdm,
            $account->nama_status_pegawai,
            $account->nama_status_aktif,
        ];
    }

    /**
     * Fixed widths: sizing every column to its content is slow on thousands of rows.
     *
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        $widths = [38, 32, 22, 16, 20, 24, 26, 18];

        return collect($widths)
            ->mapWithKeys(fn (int $width, int $index) => [Coordinate::stringFromColumnIndex($index + 1) => $width])
            ->all();
    }

    public function title(): string
    {
        return __('SISTER Accounts');
    }

    public function freezePane(): string
    {
        return 'C2';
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

    /**
     * Every text value stays text, so Excel neither rounds long numbers
     * (NIP, NIDN, NUPTK) nor drops their leading zeros.
     */
    public function bindValue(Cell $cell, mixed $value): bool
    {
        if (is_string($value)) {
            $cell->setValueExplicit($value, DataType::TYPE_STRING);

            return true;
        }

        return parent::bindValue($cell, $value);
    }
}
