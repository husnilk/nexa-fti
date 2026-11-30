<?php

use App\Models\Committee;
use App\Models\CommitteeBudget;
use App\Models\CommitteeBudgetItem;
use App\Models\CommitteeDocument;
use App\Models\CommitteeExpense;
use App\Models\CommitteeExpenseItem;
use App\Models\CommitteeMember;
use App\Models\CommitteeProgress;
use App\Models\CommitteeTask;
use App\Models\CommitteeTaskProgress;
use App\Models\Employee;
use App\Models\Meeting;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);

    Permission::findOrCreate('committee.view', 'web');
    Permission::findOrCreate('committee.manage', 'web');
    app(PermissionRegistrar::class)->forgetCachedPermissions();

    // Records such as documents and progress logs name the employee who
    // made them, so the manager is an employee.
    $this->employee = Employee::factory()->create();
    $this->manager = User::find($this->employee->id);
    $this->manager->givePermissionTo('committee.manage');
});

/**
 * @param  array<string, mixed>  $attributes
 */
function committeeWithMember(array $attributes = []): array
{
    $committee = Committee::factory()->create($attributes);
    $member = CommitteeMember::factory()->create(['committee_id' => $committee->id]);

    return [$committee, $member];
}

test('users without a committee permission cannot open the committee list', function () {
    $this->actingAs(User::factory()->create())
        ->get(route('committees.index'))
        ->assertForbidden();
});

test('users with only committee.view cannot change committees', function () {
    $viewer = User::factory()->create();
    $viewer->givePermissionTo('committee.view');

    $this->actingAs($viewer)
        ->post(route('committees.store'), ['name' => 'Panitia'])
        ->assertForbidden();
});

test('committee managers can open the committee list without the view permission', function () {
    $this->actingAs($this->manager)
        ->get(route('committees.index'))
        ->assertSuccessful();
});

test('committee list filters by search and status and counts every committee by status', function () {
    Committee::factory()->create(['name' => 'Accreditation Taskforce', 'status' => 'active']);
    Committee::factory()->create(['name' => 'Accreditation Review', 'status' => 'completed']);
    Committee::factory()->create(['name' => 'Graduation Ceremony', 'status' => 'active']);

    $this->actingAs($this->manager)
        ->get(route('committees.index', ['search' => 'accreditation', 'status' => 'active']))
        ->assertInertia(fn (Assert $page) => $page
            ->component('committees/index')
            ->has('committees.data', 1)
            ->where('committees.data.0.name', 'Accreditation Taskforce')
            ->where('summary.total', 3)
            ->where('summary.active', 2)
            ->where('summary.completed', 1));
});

test('a committee is created from the pop-up and the user returns to the list', function () {
    $this->actingAs($this->manager)
        ->from(route('committees.index'))
        ->post(route('committees.store'), [
            'code' => 'COM-2026-01',
            'name' => 'Graduation Committee',
            'start_date' => '2026-01-01',
            'end_date' => '2026-03-31',
            'status' => 'draft',
            'chairman_id' => $this->employee->id,
        ])
        ->assertRedirect(route('committees.index'))
        ->assertInertiaFlash('toast.type', 'success');

    $this->assertDatabaseHas('committees', [
        'code' => 'COM-2026-01',
        'chairman_id' => $this->employee->id,
    ]);
});

test('a committee cannot end before it starts', function () {
    $this->actingAs($this->manager)
        ->post(route('committees.store'), [
            'code' => 'COM-BACK',
            'name' => 'Backwards',
            'start_date' => '2026-05-01',
            'end_date' => '2026-04-01',
            'status' => 'draft',
        ])
        ->assertSessionHasErrors('end_date');

    $this->assertDatabaseMissing('committees', ['code' => 'COM-BACK']);
});

test('a committee keeps its own code when updated', function () {
    $committee = Committee::factory()->create(['code' => 'COM-KEEP']);

    $this->actingAs($this->manager)
        ->from(route('committees.show', $committee))
        ->patch(route('committees.update', $committee), [
            'code' => 'COM-KEEP',
            'name' => 'Renamed Committee',
            'start_date' => '2026-01-01',
            'end_date' => '2026-12-31',
            'status' => 'active',
        ])
        ->assertRedirect(route('committees.show', $committee))
        ->assertSessionHasNoErrors();

    expect($committee->fresh())->name->toBe('Renamed Committee')->status->toBe('active');
});

test('committee detail lists members, tasks with progress, finances, documents and reports', function () {
    [$committee, $member] = committeeWithMember();
    $task = CommitteeTask::factory()->create(['committee_id' => $committee->id, 'assigned_to' => $member->id]);
    CommitteeTaskProgress::factory()->create(['committee_task_id' => $task->id, 'created_by' => $this->employee->id]);
    $budget = CommitteeBudget::factory()->create(['committee_id' => $committee->id, 'prepared_by' => $this->employee->id]);
    CommitteeBudgetItem::factory()->create(['committee_budget_id' => $budget->id]);
    $expense = CommitteeExpense::factory()->create(['committee_id' => $committee->id]);
    CommitteeExpenseItem::factory()->create(['committee_expense_id' => $expense->id, 'committee_budget_item_id' => null]);
    CommitteeDocument::factory()->create(['committee_id' => $committee->id, 'uploaded_by' => $this->employee->id]);
    CommitteeProgress::factory()->create(['committee_id' => $committee->id, 'reported_by' => $this->employee->id]);

    $this->actingAs($this->manager)
        ->get(route('committees.show', $committee))
        ->assertInertia(fn (Assert $page) => $page
            ->component('committees/show')
            ->has('committee.committee_members', 1)
            ->has('committee.committee_tasks.0.committee_task_progresses', 1)
            ->where('committee.committee_tasks.0.committee_task_progresses.0.created_by.name', $this->employee->name)
            ->where('committee.committee_budgets.0.prepared_by.name', $this->employee->name)
            ->has('committee.committee_budgets.0.committee_budget_items', 1)
            ->has('committee.committee_expenses.0.committee_expense_items', 1)
            ->where('committee.committee_documents.0.uploaded_by.name', $this->employee->name)
            ->has('committee.committee_progresses', 1)
            ->where('hasMeetings', false));
});

test('deleting a committee removes everything recorded under it', function () {
    Storage::fake('public');
    Storage::disk('public')->put('committee-documents/plan.pdf', 'pdf');
    [$committee, $member] = committeeWithMember();
    $task = CommitteeTask::factory()->create(['committee_id' => $committee->id, 'assigned_to' => $member->id]);
    $progress = CommitteeTaskProgress::factory()->create(['committee_task_id' => $task->id]);
    $budget = CommitteeBudget::factory()->create(['committee_id' => $committee->id]);
    $line = CommitteeBudgetItem::factory()->create(['committee_budget_id' => $budget->id]);
    $expense = CommitteeExpense::factory()->create(['committee_id' => $committee->id]);
    $item = CommitteeExpenseItem::factory()->create(['committee_expense_id' => $expense->id, 'committee_budget_item_id' => $line->id, 'receipt_file' => null]);
    $document = CommitteeDocument::factory()->create(['committee_id' => $committee->id, 'file_path' => 'committee-documents/plan.pdf']);

    $this->actingAs($this->manager)
        ->delete(route('committees.destroy', $committee))
        ->assertRedirect(route('committees.index'));

    foreach ([$committee, $member, $task, $progress, $budget, $line, $expense, $item, $document] as $record) {
        $this->assertModelMissing($record);
    }
    Storage::disk('public')->assertMissing('committee-documents/plan.pdf');
});

test('a committee that meetings point to cannot be deleted', function () {
    $committee = Committee::factory()->create();
    Meeting::factory()->create(['committee_id' => $committee->id]);

    $this->actingAs($this->manager)
        ->from(route('committees.show', $committee))
        ->delete(route('committees.destroy', $committee))
        ->assertRedirect(route('committees.show', $committee))
        ->assertInertiaFlash('toast.type', 'error');

    $this->assertModelExists($committee);
});

test('a staff member or an outsider can be added to a committee', function () {
    $committee = Committee::factory()->create();
    $staff = Employee::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('committee-members.store'), [
            'committee_id' => $committee->id,
            'user_id' => $staff->id,
            'role' => 'Secretary',
            'is_leader' => true,
        ])
        ->assertSessionHasNoErrors();

    $this->actingAs($this->manager)
        ->post(route('committee-members.store'), [
            'committee_id' => $committee->id,
            'external_name' => 'Guest Speaker',
            'role' => 'Advisor',
        ])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('committee_members', ['committee_id' => $committee->id, 'user_id' => $staff->id, 'is_leader' => true]);
    $this->assertDatabaseHas('committee_members', ['committee_id' => $committee->id, 'user_id' => null, 'external_name' => 'Guest Speaker']);
});

test('a committee member needs a staff member or a name, and cannot be added twice', function () {
    [$committee, $member] = committeeWithMember();

    $this->actingAs($this->manager)
        ->post(route('committee-members.store'), ['committee_id' => $committee->id, 'role' => 'Advisor'])
        ->assertSessionHasErrors(['user_id', 'external_name']);

    $this->actingAs($this->manager)
        ->post(route('committee-members.store'), [
            'committee_id' => $committee->id,
            'user_id' => $member->user_id,
            'role' => 'Treasurer',
        ])
        ->assertSessionHasErrors('user_id');

    expect(CommitteeMember::where('committee_id', $committee->id)->count())->toBe(1);
});

test('a member cannot report to someone from another committee or to themselves', function () {
    [, $member] = committeeWithMember();
    [, $outsider] = committeeWithMember();

    $this->actingAs($this->manager)
        ->patch(route('committee-members.update', $member), ['role' => 'Member', 'supervisor_id' => $outsider->id])
        ->assertSessionHasErrors('supervisor_id');

    $this->actingAs($this->manager)
        ->patch(route('committee-members.update', $member), ['role' => 'Member', 'supervisor_id' => $member->id])
        ->assertSessionHasErrors('supervisor_id');
});

test('removing a member unassigns their tasks and frees their reports', function () {
    [$committee, $member] = committeeWithMember();
    $report = CommitteeMember::factory()->create(['committee_id' => $committee->id, 'supervisor_id' => $member->id]);
    $task = CommitteeTask::factory()->create(['committee_id' => $committee->id, 'assigned_to' => $member->id]);

    $this->actingAs($this->manager)
        ->delete(route('committee-members.destroy', $member))
        ->assertRedirect();

    $this->assertModelMissing($member);
    expect($task->fresh()->assigned_to)->toBeNull()
        ->and($report->fresh()->supervisor_id)->toBeNull();
});

test('a task can only be assigned to a member of its own committee', function () {
    [$committee, $member] = committeeWithMember();
    [, $outsider] = committeeWithMember();
    $task = [
        'committee_id' => $committee->id,
        'title' => 'Book the hall',
        'priority' => 'high',
        'status' => 'open',
        'start_date' => '2026-02-01',
        'due_date' => '2026-02-10',
    ];

    $this->actingAs($this->manager)
        ->post(route('committee-tasks.store'), [...$task, 'assigned_to' => $outsider->id])
        ->assertSessionHasErrors('assigned_to');

    $this->actingAs($this->manager)
        ->post(route('committee-tasks.store'), [...$task, 'assigned_to' => $member->id])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('committee_tasks', ['title' => 'Book the hall', 'assigned_to' => $member->id, 'completion_percentage' => 0]);
});

test('logging task progress records the employee and carries the percentage onto the task', function () {
    $task = CommitteeTask::factory()->create(['status' => 'open', 'completion_percentage' => 0]);

    $this->actingAs($this->manager)
        ->post(route('committee-task-progresses.store'), [
            'committee_task_id' => $task->id,
            'progress_date' => '2026-02-05',
            'progress_percentage' => 40,
            'description' => 'Venue shortlisted',
        ])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('committee_task_progress', ['committee_task_id' => $task->id, 'created_by' => $this->employee->id]);
    expect($task->fresh())->status->toBe('in_progress')->completion_percentage->toEqual('40.00');

    $this->actingAs($this->manager)
        ->post(route('committee-task-progresses.store'), [
            'committee_task_id' => $task->id,
            'progress_date' => '2026-02-09',
            'progress_percentage' => 100,
            'description' => 'Hall booked',
        ]);

    expect($task->fresh()->status)->toBe('completed');
});

test('accounts without an employee record get a validation error when logging progress', function () {
    $user = User::factory()->create();
    $user->givePermissionTo('committee.manage');
    $task = CommitteeTask::factory()->create();

    $this->actingAs($user)
        ->post(route('committee-task-progresses.store'), [
            'committee_task_id' => $task->id,
            'progress_date' => '2026-02-05',
            'progress_percentage' => 10,
            'description' => 'Started',
        ])
        ->assertSessionHasErrors('description');

    expect(CommitteeTaskProgress::count())->toBe(0);
});

test('a progress report on the committee is filed by the signed-in employee', function () {
    $committee = Committee::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('committee-progresses.store'), [
            'committee_id' => $committee->id,
            'progress_date' => '2026-03-01',
            'progress_percentage' => 55,
            'summary' => 'Halfway there',
        ])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('committee_progress', ['committee_id' => $committee->id, 'reported_by' => $this->employee->id, 'summary' => 'Halfway there']);
});

test('approving a budget records who approved it and reopening clears it', function () {
    $committee = Committee::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('committee-budgets.store'), [
            'committee_id' => $committee->id,
            'budget_number' => 'BUD-001',
            'title' => 'Ceremony budget',
            'prepared_at' => '2026-01-10',
            'status' => 'approved',
        ])
        ->assertSessionHasNoErrors();

    $budget = CommitteeBudget::where('budget_number', 'BUD-001')->sole();
    expect($budget)->prepared_by->toBe($this->employee->id)->approved_by->toBe($this->employee->id)->approved_at->not->toBeNull();

    $this->actingAs($this->manager)
        ->patch(route('committee-budgets.update', $budget), [
            'budget_number' => 'BUD-001',
            'title' => 'Ceremony budget',
            'prepared_at' => '2026-01-10',
            'status' => 'draft',
        ])
        ->assertSessionHasNoErrors();

    expect($budget->fresh())->approved_by->toBeNull()->approved_at->toBeNull();
});

test('budget line totals are worked out from quantity and unit price', function () {
    $budget = CommitteeBudget::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('committee-budget-items.store'), [
            'committee_budget_id' => $budget->id,
            'category' => 'Consumption',
            'description' => 'Lunch boxes',
            'quantity' => 40,
            'unit_price' => 35000,
            'total_amount' => 1,
        ])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('committee_budget_items', ['description' => 'Lunch boxes', 'total_amount' => 1400000]);
});

test('an expense item can only be charged to a budget line of the same committee', function () {
    $expense = CommitteeExpense::factory()->create();
    $ownLine = CommitteeBudgetItem::factory()->create([
        'committee_budget_id' => CommitteeBudget::factory()->create(['committee_id' => $expense->committee_id])->id,
    ]);
    $foreignLine = CommitteeBudgetItem::factory()->create();
    $item = [
        'committee_expense_id' => $expense->id,
        'description' => 'Banner printing',
        'quantity' => 2,
        'unit_price' => 150000,
    ];

    $this->actingAs($this->manager)
        ->post(route('committee-expense-items.store'), [...$item, 'committee_budget_item_id' => $foreignLine->id])
        ->assertSessionHasErrors('committee_budget_item_id');

    $this->actingAs($this->manager)
        ->post(route('committee-expense-items.store'), [...$item, 'committee_budget_item_id' => $ownLine->id])
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('committee_expense_items', ['committee_budget_item_id' => $ownLine->id, 'total_amount' => 300000]);
});

test('deleting a budget keeps the expense items charged to its lines', function () {
    $budget = CommitteeBudget::factory()->create();
    $line = CommitteeBudgetItem::factory()->create(['committee_budget_id' => $budget->id]);
    $item = CommitteeExpenseItem::factory()->create([
        'committee_expense_id' => CommitteeExpense::factory()->create(['committee_id' => $budget->committee_id])->id,
        'committee_budget_item_id' => $line->id,
    ]);

    $this->actingAs($this->manager)
        ->delete(route('committee-budgets.destroy', $budget))
        ->assertRedirect();

    $this->assertModelMissing($budget);
    $this->assertModelMissing($line);
    expect($item->fresh()->committee_budget_item_id)->toBeNull();
});

test('documents are uploaded, replaced and deleted with their files', function () {
    Storage::fake('public');
    $committee = Committee::factory()->create();

    $this->actingAs($this->manager)
        ->post(route('committee-documents.store'), [
            'committee_id' => $committee->id,
            'title' => 'Terms of Reference',
            'document_type' => 'tor',
            'file' => UploadedFile::fake()->create('tor.pdf', 100, 'application/pdf'),
        ])
        ->assertSessionHasNoErrors();

    $document = CommitteeDocument::where('committee_id', $committee->id)->sole();
    $firstPath = $document->file_path;
    expect($document->uploaded_by)->toBe($this->employee->id);
    Storage::disk('public')->assertExists($firstPath);

    $this->actingAs($this->manager)
        ->put(route('committee-documents.update', $document), [
            'title' => 'Terms of Reference v2',
            'document_type' => 'tor',
            'file' => UploadedFile::fake()->create('tor-v2.pdf', 100, 'application/pdf'),
        ])
        ->assertSessionHasNoErrors();

    $document->refresh();
    Storage::disk('public')->assertMissing($firstPath);
    Storage::disk('public')->assertExists($document->file_path);

    $this->actingAs($this->manager)
        ->delete(route('committee-documents.destroy', $document))
        ->assertRedirect();

    $this->assertModelMissing($document);
    Storage::disk('public')->assertMissing($document->file_path);
});
