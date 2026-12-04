<?php

use App\Exports\EmployeeExport;
use App\Models\Book;
use App\Models\CommunityService;
use App\Models\CommunityServiceMember;
use App\Models\Employee;
use App\Models\EmployeePositionHistory;
use App\Models\EmployeeType;
use App\Models\EmploymentContract;
use App\Models\EmploymentType;
use App\Models\FunctionalPosition;
use App\Models\JournalPublication;
use App\Models\Lecturer;
use App\Models\Permission;
use App\Models\Position;
use App\Models\PositionNomenclature;
use App\Models\PositionNomenclatureClassification;
use App\Models\Publication;
use App\Models\PublicationAuthor;
use App\Models\Research;
use App\Models\ResearchMember;
use App\Models\Role;
use App\Models\Staff;
use App\Models\Training;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Maatwebsite\Excel\Facades\Excel;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();

    $this->admin = User::factory()->create();
    $this->admin->assignRole(Role::findOrCreate('super-admin', 'web'));

    $eType = EmployeeType::factory()->create();
    $contract = EmploymentContract::factory()->create();
    $this->empType = EmploymentType::factory()->create([
        'employee_type_id' => $eType->id,
        'employment_contract_id' => $contract->id,
    ]);

    $this->funcPos = FunctionalPosition::create(['name' => 'Expert', 'code' => 'EXP', 'level' => 1]);
    $this->pos = Position::create(['name' => 'Head of Dept', 'grade' => 12]);
});

test('authorized user can view employee list', function () {
    actingAs($this->admin)
        ->get(route('employees.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('employees/index')
            ->has('employees')
            ->missing('employmentTypes')
        );
});

test('authorized user can open the add employee page with the form choices', function () {
    $existing = Employee::factory()->create(['employment_type_id' => $this->empType->id]);

    actingAs($this->admin)
        ->get(route('employees.create'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('employees/create')
            ->has('employmentTypes', 1)
            ->has('functionalPositions')
            ->has('positions')
            ->has('organizations')
            ->where('supervisors', fn ($supervisors) => collect($supervisors)->contains('id', $existing->id))
        );
});

test('the edit employee page leaves the employee out of the supervisors', function () {
    $employee = Employee::factory()->create(['employment_type_id' => $this->empType->id]);
    $supervisor = Employee::factory()->create(['employment_type_id' => $this->empType->id]);

    actingAs($this->admin)
        ->get(route('employees.edit', $employee))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('employees/edit')
            ->where('employee.id', $employee->id)
            ->where('supervisors', fn ($supervisors) => collect($supervisors)->contains('id', $supervisor->id)
                && ! collect($supervisors)->contains('id', $employee->id))
        );
});

test('users without hr.manage cannot open the add or edit employee pages', function () {
    $employee = Employee::factory()->create(['employment_type_id' => $this->empType->id]);
    $viewer = User::factory()->create();
    $viewer->givePermissionTo(Permission::findOrCreate('hr.view', 'web'));

    actingAs($viewer)->get(route('employees.create'))->assertForbidden();
    actingAs($viewer)->get(route('employees.edit', $employee))->assertForbidden();
});

test('authorized user can create lecturer', function () {
    actingAs($this->admin)
        ->postJson(route('employees.store'), [
            'name' => 'Dr. Jane Smith',
            'email' => 'jane@example.com',
            'emp_number' => '123456',
            'id_card_number' => 'KTP-123',
            'birth_place' => 'London',
            'birth_date' => '1980-01-01',
            'gender' => 'female',
            'religion' => 'Islam',
            'marital_status' => 'Married',
            'join_date' => '2020-01-01',
            'employment_type_id' => $this->empType->id,
            'status' => 1,
            'specialization' => 'lecturer',
            'academic_rank' => 'Professor',
            'functional_position_id' => $this->funcPos->id,
            'nuptk' => 'NUP-1',
            'expertise' => 'AI',
        ])
        ->assertRedirect(route('employees.show', Employee::where('name', 'Dr. Jane Smith')->sole()))
        ->assertInertiaFlash('toast.type', 'success');

    $this->assertDatabaseHas('employees', ['name' => 'Dr. Jane Smith']);
    $this->assertDatabaseHas('users', ['email' => 'jane@example.com']);
    $this->assertDatabaseHas('lecturers', ['academic_rank' => 'Professor']);
});

test('authorized user can create staff', function () {
    actingAs($this->admin)
        ->postJson(route('employees.store'), [
            'name' => 'Bob Builder',
            'email' => 'bob@example.com',
            'emp_number' => '7890',
            'id_card_number' => 'KTP-789',
            'birth_place' => 'New York',
            'birth_date' => '1990-05-05',
            'gender' => 'male',
            'religion' => 'Kristen',
            'marital_status' => 'Single',
            'join_date' => '2021-01-01',
            'employment_type_id' => $this->empType->id,
            'status' => 1,
            'specialization' => 'staff',
            'position_id' => $this->pos->id,
            'skills' => 'Construction',
        ])
        ->assertRedirect(route('employees.show', Employee::where('name', 'Bob Builder')->sole()));

    $this->assertDatabaseHas('employees', ['name' => 'Bob Builder']);
    $this->assertDatabaseHas('staff', ['skills' => 'Construction']);
});

test('authorized user can update employee', function () {
    $user = User::factory()->create();
    $emp = Employee::create([
        'id' => $user->id,
        'name' => 'Old Name',
        'email' => $user->email,
        'emp_number' => 'OLD-1',
        'id_card_number' => 'KTP-OLD',
        'birth_place' => 'City',
        'birth_date' => '1980-01-01',
        'gender' => 'male',
        'religion' => 'Islam',
        'marital_status' => 'Single',
        'join_date' => '2020-01-01',
        'employment_type_id' => $this->empType->id,
        'status' => 1,
    ]);

    actingAs($this->admin)
        ->patchJson(route('employees.update', $emp), [
            'name' => 'Updated Name',
            'email' => 'updated@example.com',
            'emp_number' => 'OLD-1',
            'id_card_number' => 'KTP-OLD',
            'birth_place' => 'City',
            'birth_date' => '1980-01-01',
            'gender' => 'male',
            'religion' => 'Islam',
            'marital_status' => 'Single',
            'join_date' => '2020-01-01',
            'employment_type_id' => $this->empType->id,
            'status' => 1,
        ])
        ->assertRedirect(route('employees.show', $emp));

    $this->assertDatabaseHas('employees', ['id' => $user->id, 'name' => 'Updated Name']);
    $this->assertDatabaseHas('users', ['id' => $user->id, 'email' => 'updated@example.com']);
});

test('authorized user can update employee with lecturer specialization', function () {
    $user = User::factory()->create();
    $emp = Employee::create([
        'id' => $user->id,
        'name' => 'Dr. Initial',
        'email' => $user->email,
        'emp_number' => 'LEC-1',
        'id_card_number' => 'KTP-LEC',
        'birth_place' => 'City',
        'birth_date' => '1980-01-01',
        'gender' => 'male',
        'religion' => 'Islam',
        'marital_status' => 'Single',
        'join_date' => '2020-01-01',
        'employment_type_id' => $this->empType->id,
        'status' => 1,
    ]);

    actingAs($this->admin)
        ->patchJson(route('employees.update', $emp), [
            'name' => 'Dr. Updated Lecturer',
            'email' => 'updated.lec@example.com',
            'emp_number' => 'LEC-1',
            'id_card_number' => 'KTP-LEC',
            'tax_id_number' => 'NPWP-1234',
            'birth_place' => 'New City',
            'birth_date' => '1985-05-05',
            'gender' => 'female',
            'religion' => 'Islam',
            'marital_status' => 'Married',
            'address' => 'Lecturer Street 45',
            'phone' => '08123456789',
            'join_date' => '2020-01-01',
            'employment_type_id' => $this->empType->id,
            'status' => 1,
            'specialization' => 'lecturer',
            'academic_rank' => 'Associate Professor',
            'functional_position_id' => $this->funcPos->id,
            'nuptk' => 'NUP-UPDATED',
            'expertise' => 'Cybersecurity',
        ])
        ->assertRedirect(route('employees.show', $emp));

    $this->assertDatabaseHas('employees', [
        'id' => $user->id,
        'name' => 'Dr. Updated Lecturer',
        'tax_id_number' => 'NPWP-1234',
        'address' => 'Lecturer Street 45',
        'phone' => '08123456789',
    ]);
    $this->assertDatabaseHas('lecturers', [
        'id' => $user->id,
        'academic_rank' => 'Associate Professor',
        'expertise' => 'Cybersecurity',
    ]);
});

test('authorized user can switch employee specialization from staff to lecturer', function () {
    $user = User::factory()->create();
    $emp = Employee::create([
        'id' => $user->id,
        'name' => 'Staff Switching',
        'email' => $user->email,
        'emp_number' => 'SW-1',
        'id_card_number' => 'KTP-SW',
        'birth_place' => 'City',
        'birth_date' => '1980-01-01',
        'gender' => 'male',
        'religion' => 'Islam',
        'marital_status' => 'Single',
        'join_date' => '2020-01-01',
        'employment_type_id' => $this->empType->id,
        'status' => 1,
    ]);

    Staff::create([
        'id' => $emp->id,
        'position_id' => $this->pos->id,
        'skills' => 'IT Support',
    ]);

    actingAs($this->admin)
        ->patchJson(route('employees.update', $emp), [
            'name' => 'Staff Now Lecturer',
            'email' => 'switching@example.com',
            'emp_number' => 'SW-1',
            'id_card_number' => 'KTP-SW',
            'birth_place' => 'City',
            'birth_date' => '1980-01-01',
            'gender' => 'male',
            'religion' => 'Islam',
            'marital_status' => 'Single',
            'join_date' => '2020-01-01',
            'employment_type_id' => $this->empType->id,
            'status' => 1,
            'specialization' => 'lecturer',
            'academic_rank' => 'Lektor',
            'functional_position_id' => $this->funcPos->id,
            'expertise' => 'Software Engineering',
        ])
        ->assertRedirect(route('employees.show', $emp));

    $this->assertDatabaseMissing('staff', ['id' => $emp->id]);
    $this->assertDatabaseHas('lecturers', [
        'id' => $emp->id,
        'academic_rank' => 'Lektor',
        'expertise' => 'Software Engineering',
    ]);
});

test('authorized user can delete employee', function () {
    $user = User::factory()->create();
    $emp = Employee::create([
        'id' => $user->id,
        'name' => 'To Delete',
        'email' => $user->email,
        'emp_number' => 'DEL-1',
        'id_card_number' => 'KTP-DEL',
        'birth_place' => 'City',
        'birth_date' => '1980-01-01',
        'gender' => 'male',
        'religion' => 'Islam',
        'marital_status' => 'Single',
        'join_date' => '2020-01-01',
        'employment_type_id' => $this->empType->id,
        'status' => 1,
    ]);

    actingAs($this->admin)
        ->deleteJson(route('employees.destroy', $emp))
        ->assertRedirect(route('employees.index'));

    $this->assertDatabaseMissing('employees', ['id' => $user->id]);
    $this->assertDatabaseMissing('users', ['id' => $user->id]);
});

test('authorized user can manage position history', function () {
    $user = User::factory()->create();
    $emp = Employee::create([
        'id' => $user->id,
        'name' => 'John',
        'email' => $user->email,
        'emp_number' => 'E1',
        'id_card_number' => 'C1',
        'birth_place' => 'P1',
        'birth_date' => '1990-01-01',
        'gender' => 'male',
        'religion' => 'Islam',
        'marital_status' => 'Single',
        'join_date' => '2020-01-01',
        'employment_type_id' => $this->empType->id,
    ]);

    actingAs($this->admin)
        ->postJson(route('employee-position-histories.store'), [
            'employee_id' => $emp->id,
            'position_id' => $this->pos->id,
            'start_date' => '2021-01-01',
            'decree_number' => 'DEC-01',
            'decree_date' => '2021-01-01',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('employee_position_histories', [
        'employee_id' => $emp->id,
        'decree_number' => 'DEC-01',
    ]);
});

test('authorized user can manage education history', function () {
    $user = User::factory()->create();
    $emp = Employee::create([
        'id' => $user->id,
        'name' => 'John',
        'email' => $user->email,
        'emp_number' => 'E2',
        'id_card_number' => 'C2',
        'birth_place' => 'P1',
        'birth_date' => '1990-01-01',
        'gender' => 'male',
        'religion' => 'Islam',
        'marital_status' => 'Single',
        'join_date' => '2020-01-01',
        'employment_type_id' => $this->empType->id,
    ]);

    actingAs($this->admin)
        ->postJson(route('employee-education-histories.store'), [
            'employee_id' => $emp->id,
            'degree' => 'S1',
            'institution' => 'University A',
            'major' => 'Computer Science',
            'start_year' => 2010,
            'end_year' => 2014,
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('employee_education_histories', [
        'employee_id' => $emp->id,
        'institution' => 'University A',
    ]);
});

test('authorized user can manage functional position history', function () {
    $user = User::factory()->create();
    $emp = Employee::create([
        'id' => $user->id,
        'name' => 'John',
        'email' => $user->email,
        'emp_number' => 'E3',
        'id_card_number' => 'C3',
        'birth_place' => 'P1',
        'birth_date' => '1990-01-01',
        'gender' => 'male',
        'religion' => 'Islam',
        'marital_status' => 'Single',
        'join_date' => '2020-01-01',
        'employment_type_id' => $this->empType->id,
    ]);

    Lecturer::create([
        'id' => $emp->id,
        'academic_rank' => 'Asisten Ahli',
        'functional_position_id' => $this->funcPos->id,
    ]);

    actingAs($this->admin)
        ->postJson(route('employee-functional-histories.store'), [
            'employee_id' => $emp->id,
            'functional_position_id' => $this->funcPos->id,
            'start_date' => '2021-01-01',
            'decree_number' => 'FUNC-01',
            'decree_date' => '2021-01-01',
            'decree_signer' => 'Rector',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('employee_functional_histories', [
        'employee_id' => $emp->id,
        'decree_number' => 'FUNC-01',
    ]);

    actingAs($this->admin)
        ->get(route('employees.show', $emp))
        ->assertInertia(fn ($page) => $page
            ->has('employee.functional_histories', 1)
            ->where('employee.functional_histories.0.functional_position.name', 'Expert'));
});

test('employees can be downloaded as an Excel sheet filtered by the search', function () {
    Excel::fake();
    Employee::factory()->create(['name' => 'Ani Lestari']);
    Employee::factory()->create(['name' => 'Budi Santoso']);

    actingAs($this->admin)
        ->get(route('employees.export', ['search' => 'Ani']))
        ->assertOk();

    Excel::assertDownloaded(
        str('Employees '.now()->format('Y-m-d'))->slug()->append('.xlsx')->toString(),
        fn (EmployeeExport $export) => $export->query()->pluck('name')->all() === ['Ani Lestari'],
    );
});

test('users without hr.view cannot download the employees', function () {
    actingAs(User::factory()->create())
        ->get(route('employees.export'))
        ->assertForbidden();
});

test('authorized user can manage nomenclature classification history', function () {
    $user = User::factory()->create();
    $emp = Employee::create([
        'id' => $user->id,
        'name' => 'John Staff',
        'email' => $user->email,
        'emp_number' => 'E4',
        'id_card_number' => 'C4',
        'birth_place' => 'P1',
        'birth_date' => '1990-01-01',
        'gender' => 'male',
        'religion' => 'Islam',
        'marital_status' => 'Single',
        'join_date' => '2020-01-01',
        'employment_type_id' => $this->empType->id,
    ]);

    $staff = Staff::create([
        'id' => $emp->id,
        'position_id' => $this->pos->id,
    ]);

    $nom = PositionNomenclature::create(['name' => 'Admin', 'grade' => 5]);
    $class = PositionNomenclatureClassification::create([
        'position_nomenclature_id' => $nom->id,
        'name' => 'Staff Classification',
    ]);

    actingAs($this->admin)
        ->postJson(route('nomenclature-classification-histories.store'), [
            'staff_id' => $staff->id,
            'nomenclature_classification_id' => $class->id,
            'start_date' => '2021-01-01',
            'decree_number' => 'CLASS-01',
            'decree_date' => '2021-01-01',
            'decree_signer' => 'Manager',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('nomenclature_classification_histories', [
        'staff_id' => $staff->id,
        'decree_number' => 'CLASS-01',
    ]);
});

test('authorized user can view employee profile', function () {
    $employee = Employee::factory()->create(['employment_type_id' => $this->empType->id]);
    $supervisor = Employee::factory()->create(['employment_type_id' => $this->empType->id]);

    actingAs($this->admin)
        ->get(route('employees.show', $employee))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('employees/show')
            ->where('employee.id', $employee->id)
            ->has('positions')
            ->has('functionalPositions')
            ->has('nomenclatureClassifications')
            ->has('ranks')
        );
});

test('updating an employee redirects to the detail page', function () {
    $employee = Employee::factory()->create([
        'name' => 'Initial Name',
        'employment_type_id' => $this->empType->id,
    ]);

    actingAs($this->admin)
        ->from(route('employees.edit', $employee))
        ->patchJson(route('employees.update', $employee), [
            'name' => 'Edited From Detail',
            'email' => $employee->email,
            'emp_number' => $employee->emp_number,
            'id_card_number' => $employee->id_card_number,
            'birth_place' => $employee->birth_place,
            'birth_date' => $employee->birth_date->format('Y-m-d'),
            'gender' => $employee->gender,
            'religion' => $employee->religion,
            'marital_status' => $employee->marital_status,
            'join_date' => $employee->join_date->format('Y-m-d'),
            'employment_type_id' => $this->empType->id,
            'status' => 1,
        ])
        ->assertRedirect(route('employees.show', $employee));

    $this->assertDatabaseHas('employees', [
        'id' => $employee->id,
        'name' => 'Edited From Detail',
    ]);
});

test('employee profile lists the trainings, research, community services, publications and books of the employee', function () {
    $employee = Employee::factory()->create(['employment_type_id' => $this->empType->id]);
    $other = Employee::factory()->create(['employment_type_id' => $this->empType->id]);

    $training = Training::factory()->create(['start_date' => '2024-01-01', 'end_date' => '2024-01-02']);
    $training->employees()->attach($employee->id);
    Training::factory()->create()->employees()->attach($other->id);

    $research = Research::factory()->create();
    ResearchMember::factory()->create(['research_id' => $research->id, 'user_id' => $employee->id, 'role' => 'Ketua']);
    ResearchMember::factory()->create(['research_id' => $research->id, 'user_id' => $other->id]);
    ResearchMember::factory()->create(['user_id' => $other->id]);

    $service = CommunityService::factory()->create();
    CommunityServiceMember::factory()->create(['community_service_id' => $service->id, 'user_id' => $employee->id, 'role' => 'Anggota']);
    CommunityServiceMember::factory()->create(['user_id' => $other->id]);

    $journal = Publication::factory()->create();
    JournalPublication::factory()->create(['id' => $journal->id, 'journal_name' => 'IJET']);
    PublicationAuthor::factory()->create(['publication_id' => $journal->id, 'user_id' => $employee->id, 'author_id' => $employee->id]);
    PublicationAuthor::factory()->create(['user_id' => $other->id, 'author_id' => $other->id]);

    $book = Book::factory()->create();
    $book->authors()->attach($employee->id);
    Book::factory()->create()->authors()->attach($other->id);

    actingAs($this->admin)
        ->get(route('employees.show', $employee))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->has('activities.trainings', 1)
            ->where('activities.trainings.0.id', $training->id)
            ->has('activities.research', 1)
            ->where('activities.research.0.id', $research->id)
            ->has('activities.research.0.research_members', 1)
            ->where('activities.research.0.research_members.0.role', 'Ketua')
            ->has('activities.community_services', 1)
            ->where('activities.community_services.0.community_service_members.0.role', 'Anggota')
            ->has('activities.publications', 1)
            ->where('activities.publications.0.journal_publication.journal_name', 'IJET')
            ->has('activities.books', 1)
            ->where('activities.books.0.id', $book->id)
        );
});

test('position history can be updated with a new document via a spoofed multipart request', function () {
    Storage::fake('public');

    $employee = Employee::factory()->create(['employment_type_id' => $this->empType->id]);
    $history = EmployeePositionHistory::create([
        'employee_id' => $employee->id,
        'position_id' => $this->pos->id,
        'start_date' => '2021-01-01',
        'decree_number' => 'DEC-01',
        'decree_date' => '2021-01-01',
    ]);

    actingAs($this->admin)
        ->post(route('employee-position-histories.update', $history), [
            '_method' => 'patch',
            'employee_id' => $employee->id,
            'position_id' => $this->pos->id,
            'start_date' => '2021-01-01',
            'end_date' => '2022-12-31',
            'decree_number' => 'DEC-02',
            'decree_date' => '2021-01-01',
            'document' => UploadedFile::fake()->create('decree.pdf', 100, 'application/pdf'),
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $history->refresh();

    expect($history->decree_number)->toBe('DEC-02');
    Storage::disk('public')->assertExists($history->document);
});
