<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreCertificationRequest;
use App\Http\Requests\UpdateCertificationRequest;
use App\Models\Employee;
use App\Models\EmployeeCertification;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class CertificationController extends Controller
{
    /** How many days ahead a certification counts as expiring soon. */
    private const EXPIRING_DAYS = 90;

    /**
     * Employee certifications, soonest to expire first, searchable by name,
     * institution, number or employee, with the options the form needs.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('certification.manage');

        $search = trim((string) $request->query('search', ''));
        $today = today();

        $certifications = EmployeeCertification::query()
            ->with('employee:id,name,emp_number')
            ->when($search !== '', fn (Builder $query) => $query->where(fn (Builder $query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('institution', 'like', "%{$search}%")
                ->orWhere('certification_number', 'like', "%{$search}%")
                ->orWhereHas('employee', fn (Builder $query) => $query->where('name', 'like', "%{$search}%"))))
            ->orderByRaw('expiry_date is null')
            ->orderBy('expiry_date')
            ->get();

        return Inertia::render('certifications/index', [
            'certifications' => $certifications,
            'summary' => [
                'total' => EmployeeCertification::query()->count(),
                'valid' => EmployeeCertification::query()
                    ->where(fn (Builder $query) => $query->whereNull('expiry_date')->orWhereDate('expiry_date', '>=', $today))
                    ->count(),
                'expiring' => EmployeeCertification::query()
                    ->whereDate('expiry_date', '>=', $today)
                    ->whereDate('expiry_date', '<=', $today->copy()->addDays(self::EXPIRING_DAYS))
                    ->count(),
                'expired' => EmployeeCertification::query()->whereDate('expiry_date', '<', $today)->count(),
            ],
            'expiringDays' => self::EXPIRING_DAYS,
            'employees' => $this->employeeOptions(),
            'filters' => ['search' => $search],
        ]);
    }

    public function store(StoreCertificationRequest $request): RedirectResponse
    {
        Gate::authorize('certification.manage');

        $validated = $request->safe()->except('certificate_file');

        if ($request->hasFile('certificate_file')) {
            $validated['certificate_file'] = $request->file('certificate_file')->store('employee/certification', 'public');
        }

        EmployeeCertification::create($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Certification created successfully.')]);

        return back();
    }

    /**
     * A certification with its employee, plus the options the edit form needs.
     */
    public function show(EmployeeCertification $certification): Response
    {
        Gate::authorize('certification.manage');

        return Inertia::render('certifications/show', [
            'certification' => $certification->load('employee:id,name,emp_number'),
            'expiringDays' => self::EXPIRING_DAYS,
            'employees' => $this->employeeOptions(),
        ]);
    }

    public function update(UpdateCertificationRequest $request, EmployeeCertification $certification): RedirectResponse
    {
        Gate::authorize('certification.manage');

        $validated = $request->safe()->except('certificate_file');

        if ($request->hasFile('certificate_file')) {
            if ($certification->certificate_file) {
                Storage::disk('public')->delete($certification->certificate_file);
            }

            $validated['certificate_file'] = $request->file('certificate_file')->store('employee/certification', 'public');
        }

        $certification->update($validated);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Certification updated successfully.')]);

        return back();
    }

    public function destroy(EmployeeCertification $certification): RedirectResponse
    {
        Gate::authorize('certification.manage');

        if ($certification->certificate_file) {
            Storage::disk('public')->delete($certification->certificate_file);
        }

        $certification->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Certification deleted successfully.')]);

        return redirect()->route('certifications.index');
    }

    /**
     * The employees offered in the certification form, active ones first by name.
     *
     * @return Collection<int, Employee>
     */
    private function employeeOptions(): Collection
    {
        return Employee::query()
            ->orderByDesc('status')
            ->orderBy('name')
            ->get(['id', 'name', 'emp_number'])
            ->toBase();
    }
}
