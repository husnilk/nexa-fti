<?php

namespace App\Exports;

use App\Models\Publication;
use App\Models\PublicationAuthor;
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
 * Publications (journal articles and conference proceedings) as an Excel sheet,
 * one row each.
 */
class PublicationExport extends DefaultValueBinder implements FromQuery, WithColumnWidths, WithCustomValueBinder, WithFreezePane, WithHeadings, WithMapping, WithStyles, WithTitle
{
    /**
     * @param  Builder<Publication>  $publications  the publications to list, already scoped and filtered
     */
    public function __construct(
        private Builder $publications,
    ) {}

    /**
     * @return Builder<Publication>
     */
    public function query(): Builder
    {
        return $this->publications->with([
            'journalPublication',
            'conferenceProceeding',
            'research:id,title',
            'publicationAuthors' => fn ($query) => $query->with('user:id,name')->orderBy('author_order'),
        ]);
    }

    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            __('Title'),
            __('Type'),
            __('Publication Date'),
            __('Authors'),
            __('Venue'),
            __('Publisher'),
            __('ISSN / ISBN'),
            __('Volume'),
            __('Issue'),
            __('Pages'),
            __('Indexing'),
            __('Quartile'),
            __('Conference Location'),
            __('Conference Date'),
            __('DOI'),
            __('URL'),
            __('Research'),
            __('Abstract'),
        ];
    }

    /**
     * @param  Publication  $publication
     * @return list<string|null>
     */
    public function map($publication): array
    {
        $journal = $publication->journalPublication;
        $conference = $publication->conferenceProceeding;

        $authors = $publication->publicationAuthors
            ->map(fn (PublicationAuthor $author): ?string => $author->user
                ? ($author->is_corresponding ? "{$author->user->name} (".__('Corresponding').')' : $author->user->name)
                : null)
            ->filter()
            ->implode('; ');

        return [
            $publication->title,
            match (true) {
                $journal !== null => __('Journal'),
                $conference !== null => __('Conference'),
                default => __('Unknown'),
            },
            $publication->publication_date?->format('Y-m-d'),
            $authors !== '' ? $authors : null,
            $journal?->journal_name ?? $conference?->conference_name,
            $journal?->publisher ?? $conference?->publisher,
            $journal?->issn ?? $conference?->isbn,
            $journal?->volume,
            $journal?->issue,
            $journal?->pages ?? $conference?->pages,
            $journal?->indexing ?? $conference?->indexing,
            $journal?->quartile,
            $conference?->conference_location,
            $conference?->conference_date?->format('Y-m-d'),
            $publication->doi,
            $publication->url,
            $publication->research?->title,
            $publication->abstract,
        ];
    }

    /**
     * Fixed widths: sizing every column to its content is slow on thousands of rows.
     *
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        $widths = [44, 14, 16, 40, 32, 24, 18, 10, 10, 14, 16, 10, 24, 16, 28, 32, 36, 48];

        return collect($widths)
            ->mapWithKeys(fn (int $width, int $index) => [Coordinate::stringFromColumnIndex($index + 1) => $width])
            ->all();
    }

    public function title(): string
    {
        return __('Publications');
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
     * Keep text values explicit so ISSN, ISBN, and page ranges (e.g. "10-15")
     * are not rounded or turned into dates by Excel.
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
