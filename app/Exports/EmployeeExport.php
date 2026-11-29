<?php

namespace App\Exports;

use App\Models\Employee;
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
 * Employees as a sheet, one row each. The personal columns (NIK, NPWP, birth
 * place and date, address, phone) are included only when asked for, for
 * users who may change employees.
 */
class EmployeeExport extends DefaultValueBinder implements FromQuery, WithColumnWidths, WithCustomValueBinder, WithFreezePane, WithHeadings, WithMapping, WithStyles, WithTitle
{
    /**
     * @param  Builder<Employee>  $employees  the employees to list, already scoped and filtered
     */
    public function __construct(
        private Builder $employees,
        private bool $includePersonalData,
    ) {}

    /**
     * @return Builder<Employee>
     */
    public function query(): Builder
    {
        return $this->employees
            ->with([
                'organization:id,name',
                'employmentType:id,employee_type_id,employment_contract_id',
                'employmentType.employeeType:id,name',
                'employmentType.employmentContract:id,name',
            ])
            ->withExists('lecturer');
    }

    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            __('NIP'),
            __('Name'),
            ...($this->includePersonalData ? [
                __('ID Card Number'),
                __('Tax ID (NPWP)'),
                __('Birth Place'),
                __('Birth Date'),
                __('Address'),
                __('Phone'),
            ] : []),
            __('Email'),
            __('Gender'),
            __('Religion'),
            __('Marital Status'),
            __('Join Date'),
            __('Type'),
            __('Employee Type'),
            __('Employment Contract'),
            __('Organization'),
            __('Status'),
        ];
    }

    /**
     * @param  Employee  $employee
     * @return list<mixed>
     */
    public function map($employee): array
    {
        return [
            $employee->emp_number,
            $employee->name,
            ...($this->includePersonalData ? [
                $employee->id_card_number,
                $employee->tax_id_number,
                $employee->birth_place,
                $employee->birth_date?->format('Y-m-d'),
                $employee->address,
                $employee->phone,
            ] : []),
            $employee->email,
            match ($employee->gender) {
                'male' => __('Male'),
                'female' => __('Female'),
                default => $employee->gender,
            },
            $employee->religion,
            $employee->marital_status,
            $employee->join_date?->format('Y-m-d'),
            $employee->lecturer_exists ? __('Lecturer') : __('Staff'),
            $employee->employmentType?->employeeType?->name,
            $employee->employmentType?->employmentContract?->name,
            $employee->organization?->name,
            $employee->status === Employee::STATUS_ACTIVE ? __('Active') : __('Inactive'),
        ];
    }

    /**
     * Fixed widths: sizing every column to its content is slow on thousands of rows.
     *
     * @return array<string, int>
     */
    public function columnWidths(): array
    {
        $widths = [22, 32, ...($this->includePersonalData ? [20, 20, 18, 12, 40, 16] : []), 30, 12, 12, 16, 12, 10, 20, 20, 36, 10];

        return collect($widths)
            ->mapWithKeys(fn (int $width, int $index) => [Coordinate::stringFromColumnIndex($index + 1) => $width])
            ->all();
    }

    public function title(): string
    {
        return __('Employees');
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
     * (NIP, NIK, NPWP, phone) nor drops their leading zeros.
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
