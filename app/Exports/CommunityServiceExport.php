<?php

namespace App\Exports;

use App\Models\CommunityService;
use App\Models\CommunityServiceMember;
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
 * Community service projects as an Excel sheet, one row each.
 */
class CommunityServiceExport extends DefaultValueBinder implements FromQuery, WithColumnWidths, WithCustomValueBinder, WithFreezePane, WithHeadings, WithMapping, WithStyles, WithTitle
{
    /**
     * @param  Builder<CommunityService>  $communityServices  the community service projects to list, already scoped and filtered
     */
    public function __construct(
        private Builder $communityServices,
    ) {}

    /**
     * @return Builder<CommunityService>
     */
    public function query(): Builder
    {
        return $this->communityServices->with([
            'communityServiceMembers' => fn ($query) => $query->with('user:id,name')->orderBy('created_at'),
        ]);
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
            __('Location'),
            __('Funding Source'),
            __('Members'),
            __('Description'),
        ];
    }

    /**
     * @param  CommunityService  $service
     * @return list<string|null>
     */
    public function map($service): array
    {
        $members = $service->communityServiceMembers
            ->map(fn (CommunityServiceMember $member): ?string => $member->user
                ? ($member->role ? "{$member->user->name} ({$member->role})" : $member->user->name)
                : null)
            ->filter()
            ->implode('; ');

        return [
            $service->title,
            match ($service->status) {
                'proposed' => __('Proposed'),
                'ongoing' => __('Ongoing'),
                'completed' => __('Completed'),
                default => $service->status,
            },
            $service->start_date?->format('Y-m-d'),
            $service->end_date?->format('Y-m-d'),
            $service->location,
            $service->funding_source,
            $members !== '' ? $members : null,
            $service->description,
        ];
    }

    /**
     * Fixed widths: sizing every column to its content is slow on thousands of rows.
     *
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        $widths = [44, 16, 14, 14, 28, 26, 40, 48];

        return collect($widths)
            ->mapWithKeys(fn (int $width, int $index) => [Coordinate::stringFromColumnIndex($index + 1) => $width])
            ->all();
    }

    public function title(): string
    {
        return __('Community Service');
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
     * Keep text values explicit so strings that look numeric are not coerced by Excel.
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
