<?php

namespace App\Exports;

use App\Models\Book;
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
 * Authored books as an Excel sheet, one row each.
 */
class BookExport extends DefaultValueBinder implements FromQuery, WithColumnWidths, WithCustomValueBinder, WithFreezePane, WithHeadings, WithMapping, WithStyles, WithTitle
{
    /**
     * @param  Builder<Book>  $books  the books to list, already scoped and filtered
     */
    public function __construct(
        private Builder $books,
    ) {}

    /**
     * @return Builder<Book>
     */
    public function query(): Builder
    {
        return $this->books->with('authors:id,name');
    }

    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            __('Title'),
            __('Authors'),
            __('Type'),
            __('Publisher'),
            __('Publication Year'),
            __('ISBN'),
            __('Description'),
        ];
    }

    /**
     * @param  Book  $book
     * @return list<string|int|null>
     */
    public function map($book): array
    {
        $authors = $book->authors->pluck('name')->filter()->implode('; ');

        return [
            $book->title,
            $authors !== '' ? $authors : null,
            $book->type,
            $book->publisher,
            $book->publication_year,
            $book->isbn,
            $book->description,
        ];
    }

    /**
     * Fixed widths: sizing every column to its content is slow on thousands of rows.
     *
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        $widths = [44, 36, 20, 26, 16, 20, 48];

        return collect($widths)
            ->mapWithKeys(fn (int $width, int $index) => [Coordinate::stringFromColumnIndex($index + 1) => $width])
            ->all();
    }

    public function title(): string
    {
        return __('Authored Books');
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
     * Keep text values explicit so 13-digit ISBNs stay strings while
     * publication_year remains a numeric cell.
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
