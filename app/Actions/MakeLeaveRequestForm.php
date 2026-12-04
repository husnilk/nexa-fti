<?php

namespace App\Actions;

use App\Models\LeaveApproval;
use App\Models\LeaveRequest;
use App\Models\LeaveType;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonInterface;
use Illuminate\Http\Response;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;

/**
 * The "Formulir Permintaan dan Pemberian Cuti" for a leave request, as a PDF
 * download. Signatures are replaced with check marks: the requester's once the
 * request is submitted, each approver's once they have decided.
 */
class MakeLeaveRequestForm
{
    /**
     * The leave types printed on the form, by code, in the form's order.
     *
     * @var array<string, string>
     */
    public const LEAVE_TYPES = [
        'CT' => 'Cuti Tahunan',
        'CB' => 'Cuti Besar',
        'CS' => 'Cuti Sakit',
        'CM' => 'Cuti Melahirkan',
        'CAP' => 'Cuti Karena Alasan Penting',
        'CLTN' => 'Cuti di Luar Tanggungan Negara',
    ];

    public function __construct(
        private SummarizeLeaveEmployee $summarizeEmployee,
        private GetLeaveQuota $getLeaveQuota,
    ) {}

    public function download(LeaveRequest $leaveRequest): Response
    {
        $name = Str::slug("formulir-cuti {$leaveRequest->employee?->name} {$leaveRequest->start_date?->toDateString()}");

        return Pdf::loadView('pdf.leave-request-form', $this->data($leaveRequest))
            ->setPaper('a4')
            ->download("{$name}.pdf");
    }

    /**
     * @return array<string, mixed>
     */
    public function data(LeaveRequest $leaveRequest): array
    {
        $leaveRequest->loadMissing(['employee', 'leaveType', 'leaveApprovals.approver']);
        $year = $leaveRequest->start_date->year;
        $approvals = $leaveRequest->leaveApprovals->keyBy('level');

        return [
            'leaveRequest' => $leaveRequest,
            'employee' => $this->summarizeEmployee->handle($leaveRequest->employee),
            'leaveTypes' => self::LEAVE_TYPES,
            'chosenCode' => $leaveRequest->leaveType?->code,
            'duration' => $leaveRequest->leaveType?->unit_quota === LeaveType::UNIT_MONTHS
                ? "{$leaveRequest->total_days} hari kalender"
                : "{$leaveRequest->total_days} hari kerja",
            'annualRemaining' => $this->annualRemaining($leaveRequest, $year),
            'year' => $year,
            'date' => $this->formatDate($leaveRequest->submitted_at ?? $leaveRequest->created_at ?? now()),
            'supervisor' => $this->decision($approvals->get(1)?->setRelation('leaveRequest', $leaveRequest)),
            'official' => $this->decision($approvals->get(2)?->setRelation('leaveRequest', $leaveRequest)),
            'isSubmitted' => $leaveRequest->status !== LeaveRequest::STATUS_DRAFT,
        ];
    }

    /**
     * What is left of the annual leave in the request's year and the two years before.
     *
     * @return array<string, ?int>
     */
    private function annualRemaining(LeaveRequest $leaveRequest, int $year): array
    {
        $annual = LeaveType::query()->where('code', 'CT')->first();

        return collect(['N-2' => $year - 2, 'N-1' => $year - 1, 'N' => $year])
            ->map(fn (int $forYear): ?int => $annual
                ? $this->getLeaveQuota->handle($leaveRequest->employee, $annual, $forYear)['available']
                : null)
            ->all();
    }

    /**
     * @return array{name: ?string, emp_number: ?string, status: string, notes: ?string, date: ?string, changed_dates: ?string}|null
     */
    private function decision(?LeaveApproval $approval): ?array
    {
        if (! $approval) {
            return null;
        }

        return [
            'name' => $approval->approver?->name,
            'emp_number' => $approval->approver?->emp_number,
            'status' => $approval->status,
            'notes' => $approval->notes,
            'date' => $approval->action_date ? $this->formatDate($approval->action_date) : null,
            'changed_dates' => $approval->status === LeaveApproval::STATUS_MODIFIED && $approval->leaveRequest->original_start_date
                ? sprintf('Diubah dari %s s/d %s menjadi %s s/d %s',
                    $this->formatDate($approval->leaveRequest->original_start_date),
                    $this->formatDate($approval->leaveRequest->original_end_date),
                    $this->formatDate($approval->leaveRequest->start_date),
                    $this->formatDate($approval->leaveRequest->end_date))
                : null,
        ];
    }

    /** A date as the form writes it, e.g. "1 Desember 2026"; timestamps may come as Unix seconds. */
    private function formatDate(CarbonInterface|int|string $date): string
    {
        $date = is_int($date) ? Carbon::createFromTimestamp($date, config('app.timezone')) : Carbon::parse($date);

        return $date->locale('id')->translatedFormat('j F Y');
    }
}
