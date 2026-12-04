<?php

namespace App\Exports;

use App\Models\Research;
use App\Models\ResearchMember;
use Illuminate\Database\Eloquent\Builder;
use Maatwebsite\Excel\Concerns\FromQuery;
use Maatwebsite\Excel\Concerns\WithColumnFormatting;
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
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * Research projects as an Excel sheet, one row each.
 */
class ResearchExport extends DefaultValueBinder implements FromQuery, WithColumnFormatting, WithColumnWidths, WithCustomValueBinder, WithFreezePane, WithHeadings, WithMapping, WithStyles, WithTitle
{
    /**
     * @param  Builder<Research>  $research  the research projects to list, already scoped and filtered
     */
    public function __construct(
        private Builder $research,
    ) {}

    /**
     * @return Builder<Research>
     */
    public function query(): Builder
    {
        return $this->research
            ->with([
                'researchMembers' => fn ($query) => $query->with('user:id,name')->orderBy('created_at'),
            ])
            ->withCount('publications');
    }

    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            __('Title'),
            __('Status'),
            __('Start Date'),
            __('End Date'),
            __('Funding Source'),
            __('Budget'),
            __('Members'),
            __('Publications'),
            __('Description'),
        ];
    }

    /**
     * @param  Research  $research
     * @return list<string|int|float|null>
     */
    public function map($research): array
    {
        $members = $research->researchMembers
            ->map(fn (ResearchMember $member): ?string => $member->user
                ? ($member->role ? "{$member->user->name} ({$member->role})" : $member->user->name)
                : null)
            ->filter()
            ->implode('; ');

        return [
            $research->title,
            match ($research->status) {
                'proposed' => __('Proposed'),
                'ongoing' => __('Ongoing'),
                'completed' => __('Completed'),
                default => $research->status,
            },
            $research->start_date?->format('Y-m-d'),
            $research->end_date?->format('Y-m-d'),
            $research->funding_source,
            $research->budget !== null ? (float) $research->budget : null,
            $members !== '' ? $members : null,
            (int) ($research->publications_count ?? 0),
            $research->description,
        ];
    }

    /**
     * @return array<string, string>
     */
    public function columnFormats(): array
    {
        return [
            'F' => NumberFormat::FORMAT_NUMBER_COMMA_SEPARATED1,
        ];
    }

    /**
     * Fixed widths: sizing every column to its content is slow on thousands of rows.
     *
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        $widths = [44, 16, 14, 14, 26, 20, 40, 14, 48];

        return collect($widths)
            ->mapWithKeys(fn (int $width, int $index) => [Coordinate::stringFromColumnIndex($index + 1) => $width])
            ->all();
    }

    public function title(): string
    {
        return __('Research');
    }

    public function freezePane(): string
    {
        return 'B2';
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
     * Keep text values explicit so strings that look numeric are not coerced by Excel,
     * while numbers (budget, publication count) remain numeric cells.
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
