<?php

namespace App\Http\Controllers\Hr;

use App\Exports\EmployeeExport;
use App\Http\Controllers\Controller;
use App\Http\Requests\StoreEmployeeRequest;
use App\Http\Requests\UpdateEmployeeRequest;
use App\Models\Account;
use App\Models\Employee;
use App\Models\EmployeeAccount;
use App\Models\EmployeeRank;
use App\Models\EmployeeTransfer;
use App\Models\EmploymentType;
use App\Models\FunctionalPosition;
use App\Models\Lecturer;
use App\Models\Organization;
use App\Models\Position;
use App\Models\PositionNomenclatureClassification;
use App\Models\Role;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class EmployeeController extends Controller
{
    public function __construct()
    {
        $this->middleware('permission:hr.view')->only(['index', 'show', 'export']);
        $this->middleware('permission:hr.manage')->only(['create', 'store', 'edit', 'update', 'destroy']);
    }

    /**
     * Display a listing of the resource.
     */
    public function index(): Response
    {
        $search = request('search');

        return Inertia::render('employees/index', [
            'employees' => $this->searchedEmployees($search)
                ->with(['employmentType.employeeType', 'employmentType.employmentContract', 'organization:id,name', 'lecturer', 'staff'])
                ->latest()
                ->get(),
            'filters' => ['search' => $search],
            'employmentTypes' => EmploymentType::with(['employeeType', 'employmentContract'])->get(),
            'functionalPositions' => FunctionalPosition::all(),
            'positions' => Position::all(),
            'supervisors' => Employee::select('id', 'name', 'emp_number')->orderBy('name')->get(),
            'organizations' => $this->organizationOptions(),
            'can' => ['transfer' => request()->user()->can('viewAny', EmployeeTransfer::class)],
        ]);
    }

    /**
     * Download the employees matching the list filters (search, type and
     * status) as an Excel sheet.
     */
    public function export(Request $request): BinaryFileResponse
    {
        $type = $request->input('type');
        $status = $request->input('status');

        $employees = $this->searchedEmployees($request->string('search')->trim()->value())
            ->when($type === 'lecturer', fn (Builder $query) => $query->has('lecturer'))
            ->when($type === 'staff', fn (Builder $query) => $query->has('staff'))
            ->when($status === 'active', fn (Builder $query) => $query->where('status', Employee::STATUS_ACTIVE))
            ->when($status === 'inactive', fn (Builder $query) => $query->where('status', '!=', Employee::STATUS_ACTIVE))
            ->orderBy('name');

        return Excel::download(
            new EmployeeExport($employees, includePersonalData: $request->user()->can('hr.manage')),
            str(__('Employees').' '.now()->format('Y-m-d'))->slug()->append('.xlsx')->toString(),
        );
    }

    /**
     * Employees whose name, number or email contains the search term.
     *
     * @return Builder<Employee>
     */
    private function searchedEmployees(?string $search): Builder
    {
        return Employee::query()
            ->when($search, fn (Builder $query, string $search) => $query->where(fn (Builder $query) => $query
                ->where('name', 'like', "%{$search}%")
                ->orWhere('emp_number', 'like', "%{$search}%")
                ->orWhere('email', 'like', "%{$search}%")));
    }

    /**
     * The organizations an employee can belong to, for the forms.
     *
     * @return Collection<int, Organization>
     */
    private function organizationOptions(): Collection
    {
        return Organization::query()->orderBy('name')->get(['id', 'name']);
    }

    /**
     * Show the form for creating a new resource.
     */
    public function create(): Response
    {
        return Inertia::render('employees/create', [
            'employmentTypes' => EmploymentType::with(['employeeType', 'employmentContract'])->get(),
            'functionalPositions' => FunctionalPosition::all(),
            'positions' => Position::all(),
            'supervisors' => Employee::all(),
            'organizations' => $this->organizationOptions(),
        ]);
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(StoreEmployeeRequest $request): RedirectResponse
    {
        DB::transaction(function () use ($request) {
            $user = User::create([
                'name' => $request->name,
                'email' => $request->email,
                'password' => Hash::make('password'), // Default password
                'is_active' => $request->status == 1,
            ]);

            $user->assignRole(Role::findOrCreate('user', 'web'));

            $employee = Employee::create([
                'id' => $user->id,
                'emp_number' => $request->emp_number,
                'id_card_number' => $request->id_card_number,
                'tax_id_number' => $request->tax_id_number,
                'name' => $request->name,
                'birth_place' => $request->birth_place,
                'birth_date' => $request->birth_date,
                'gender' => $request->gender,
                'religion' => $request->religion,
                'marital_status' => $request->marital_status,
                'address' => $request->address,
                'phone' => $request->phone,
                'email' => $request->email,
                'join_date' => $request->join_date,
                'employment_type_id' => $request->employment_type_id,
                'supervisor_id' => $request->supervisor_id,
                'organization_id' => $request->organization_id,
                'status' => $request->status,
            ]);

            if ($request->specialization === 'lecturer') {
                Lecturer::create([
                    'id' => $employee->id,
                    'academic_rank' => $request->academic_rank,
                    'functional_position_id' => $request->functional_position_id,
                    'nuptk' => $request->nuptk,
                    'expertise' => $request->expertise,
                ]);
            } else {
                Staff::create([
                    'id' => $employee->id,
                    'position_id' => $request->position_id,
                    'skills' => $request->skills,
                ]);
            }
        });

        return redirect()->route('employees.index');
    }

    /**
     * Display the specified resource.
     */
    public function show(Request $request, Employee $employee): Response
    {
        $canManageAccounts = $request->user()->can('hr.admin');
        $canManage = $request->user()->can('hr.manage');

        return Inertia::render('employees/show', [
            'employee' => $employee->load([
                'user', 'employmentType.employeeType', 'employmentType.employmentContract',
                'supervisor', 'organization:id,name', 'lecturer.functionalPosition', 'staff.position',
                'positionHistories.position', 'educationHistories', 'certifications',
                'functionalHistories.functionalPosition',
                'staff.nomenclatureClassificationHistories.nomenclatureClassification',
                'familyMembers',
                'rankHistories.rank',
            ]),
            'positions' => Position::all(),
            'functionalPositions' => FunctionalPosition::all(),
            'nomenclatureClassifications' => PositionNomenclatureClassification::all(),
            'ranks' => EmployeeRank::orderBy('order')->get(),
            'employeeAccounts' => $canManageAccounts ? $this->employeeAccounts($employee) : null,
            'accounts' => $canManageAccounts ? Account::query()->orderBy('name')->get(['id', 'name', 'logo']) : null,
            'syncAccounts' => $canManage ? $this->syncAccounts($employee) : [],
            'can' => [
                'update' => $canManage,
                'manageAccounts' => $canManageAccounts,
            ],
        ]);
    }

    /**
     * The employee's links to accounts, ordered by account name.
     *
     * @return list<array{id: string, employee_account_id: string, account: Account}>
     */
    private function employeeAccounts(Employee $employee): array
    {
        return EmployeeAccount::query()
            ->where('employee_id', $employee->id)
            ->with('account:id,name,logo')
            ->get()
            ->sortBy('account.name', SORT_NATURAL | SORT_FLAG_CASE)
            ->values()
            ->map(fn (EmployeeAccount $link) => [
                'id' => $link->id,
                'employee_account_id' => $link->employee_account_id,
                'account' => $link->account,
            ])
            ->all();
    }

    /**
     * The accounts linked to the employee, for the synchronize menu; syncable
     * tells whether the account can synchronize the employee's data.
     *
     * @return list<array{id: string, name: string, logo_url: ?string, syncable: bool}>
     */
    private function syncAccounts(Employee $employee): array
    {
        return Account::query()
            ->whereHas('employeeAccounts', fn ($query) => $query->where('employee_id', $employee->id))
            ->orderBy('name')
            ->get(['id', 'name', 'logo'])
            ->map(fn (Account $account): array => [
                'id' => $account->id,
                'name' => $account->name,
                'logo_url' => $account->logo_url,
                'syncable' => in_array($account->name, EmployeeSyncController::SYNCABLE, true),
            ])
            ->all();
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(Employee $employee): Response
    {
        return Inertia::render('employees/edit', [
            'employee' => $employee->load(['lecturer', 'staff']),
            'employmentTypes' => EmploymentType::with(['employeeType', 'employmentContract'])->get(),
            'functionalPositions' => FunctionalPosition::all(),
            'positions' => Position::all(),
            'supervisors' => Employee::where('id', '!=', $employee->id)->get(),
            'organizations' => $this->organizationOptions(),
        ]);
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(UpdateEmployeeRequest $request, Employee $employee): RedirectResponse
    {
        DB::transaction(function () use ($request, $employee) {
            $employeeData = $request->validated();
            if (array_key_exists('supervisor_id', $employeeData) && empty($employeeData['supervisor_id'])) {
                $employeeData['supervisor_id'] = null;
            }

            $employee->update($employeeData);

            if ($employee->user) {
                $employee->user->update([
                    'name' => $request->name,
                    'email' => $request->email,
                    'is_active' => $request->status == 1,
                ]);
            }

            $specialization = $request->input(
                'specialization',
                $employee->lecturer ? 'lecturer' : ($employee->staff ? 'staff' : null)
            );

            if ($specialization === 'lecturer') {
                $lecturerData = [
                    'academic_rank' => $request->academic_rank,
                    'functional_position_id' => $request->functional_position_id ?: null,
                    'nuptk' => $request->nuptk,
                    'expertise' => $request->expertise,
                ];

                if ($employee->lecturer) {
                    $employee->lecturer->update($lecturerData);
                } else {
                    Lecturer::create(array_merge(['id' => $employee->id], $lecturerData));
                }

                if ($employee->staff) {
                    $employee->staff->delete();
                }
            } elseif ($specialization === 'staff') {
                $staffData = [
                    'position_id' => $request->position_id ?: null,
                    'skills' => $request->skills,
                ];

                if ($employee->staff) {
                    $employee->staff->update($staffData);
                } else {
                    Staff::create(array_merge(['id' => $employee->id], $staffData));
                }

                if ($employee->lecturer) {
                    $employee->lecturer->delete();
                }
            }
        });

        return redirect()->route('employees.index');
    }

    /**
     * Remove the specified resource from storage.
     */
    public function destroy(Employee $employee): RedirectResponse
    {
        DB::transaction(function () use ($employee) {
            // User delete will cascade to employee and specialization
            $employee->user->delete();
        });

        return redirect()->route('employees.index');
    }
}
