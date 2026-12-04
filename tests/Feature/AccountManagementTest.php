<?php

use App\Models\Account;
use App\Models\Employee;
use App\Models\EmployeeAccount;
use App\Models\Permission;
use App\Models\User;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Spatie\Permission\PermissionRegistrar;

use function Pest\Laravel\actingAs;

beforeEach(function () {
    $this->withoutMiddleware(PreventRequestForgery::class);
    app()[PermissionRegistrar::class]->forgetCachedPermissions();
    Permission::findOrCreate('hr.admin', 'web');
    Permission::findOrCreate('hr.manage', 'web');

    $this->admin = User::factory()->create();
    $this->admin->givePermissionTo('hr.admin');

    $this->account = Account::factory()->create(['name' => 'SSO Unand']);
    $this->employee = Employee::factory()->create(['status' => Employee::STATUS_ACTIVE]);
});

it('is only open to users with hr.admin', function () {
    $user = User::factory()->create();
    $user->givePermissionTo('hr.manage');
    $link = EmployeeAccount::factory()->create(['account_id' => $this->account->id]);

    actingAs($user)->get(route('accounts.index'))->assertForbidden();
    actingAs($user)->get(route('accounts.show', $this->account))->assertForbidden();
    actingAs($user)->post(route('accounts.store'), ['name' => 'Bank'])->assertForbidden();
    actingAs($user)->put(route('accounts.update', $this->account), ['name' => 'Bank'])->assertForbidden();
    actingAs($user)->delete(route('accounts.destroy', $this->account))->assertForbidden();
    actingAs($user)->post(route('accounts.employee-accounts.store', $this->account), [
        'employee_id' => $this->employee->id,
        'employee_account_id' => '123',
    ])->assertForbidden();
    actingAs($user)->put(route('accounts.employee-accounts.update', [$this->account, $link]), ['employee_account_id' => '1'])->assertForbidden();
    actingAs($user)->delete(route('accounts.employee-accounts.destroy', [$this->account, $link]))->assertForbidden();
});

it('lists the accounts with the number of employees holding each', function () {
    EmployeeAccount::factory()->count(2)->create(['account_id' => $this->account->id]);
    Account::factory()->create(['name' => 'Bank Nagari']);

    actingAs($this->admin)
        ->get(route('accounts.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('accounts/index')
            ->has('accounts', 2)
            ->where('accounts.0.name', 'Bank Nagari')
            ->where('accounts.0.employee_accounts_count', 0)
            ->where('accounts.1.name', 'SSO Unand')
            ->where('accounts.1.employee_accounts_count', 2));
});

it('flags the SISTER account so its downloaded employees can be opened from it', function () {
    $sister = Account::factory()->create(['name' => Account::SISTER]);

    actingAs($this->admin)
        ->get(route('accounts.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('accounts.0.name', Account::SISTER)
            ->where('accounts.0.is_sister', true)
            ->where('accounts.1.name', 'SSO Unand')
            ->where('accounts.1.is_sister', false));

    actingAs($this->admin)
        ->get(route('accounts.show', $sister))
        ->assertInertia(fn (Assert $page) => $page->where('account.is_sister', true));

    actingAs($this->admin)
        ->get(route('accounts.show', $this->account))
        ->assertInertia(fn (Assert $page) => $page->where('account.is_sister', false));
});

it('adds, renames and deletes accounts', function () {
    actingAs($this->admin)->post(route('accounts.store'), ['name' => '  SISTER  '])->assertRedirect();
    $account = Account::firstWhere('name', 'SISTER');
    expect($account)->not->toBeNull();

    actingAs($this->admin)->put(route('accounts.update', $account), ['name' => 'SISTER Kemdikbud'])->assertRedirect();
    expect($account->fresh()->name)->toBe('SISTER Kemdikbud');

    EmployeeAccount::factory()->create(['account_id' => $account->id]);

    actingAs($this->admin)->delete(route('accounts.destroy', $account))->assertRedirect(route('accounts.index'));
    expect(Account::find($account->id))->toBeNull()
        ->and(EmployeeAccount::where('account_id', $account->id)->exists())->toBeFalse();
});

it('requires a unique account name', function () {
    actingAs($this->admin)->post(route('accounts.store'), ['name' => 'SSO Unand'])->assertSessionHasErrors('name');
    actingAs($this->admin)->post(route('accounts.store'), ['name' => ''])->assertSessionHasErrors('name');
    actingAs($this->admin)->put(route('accounts.update', $this->account), ['name' => 'SSO Unand'])->assertSessionHasNoErrors();
    Account::factory()->create(['name' => 'Bank Nagari']);
    actingAs($this->admin)->put(route('accounts.update', $this->account), ['name' => 'Bank Nagari'])->assertSessionHasErrors('name');
});

it('stores, changes and clears the server URL of an account', function () {
    actingAs($this->admin)->post(route('accounts.store'), [
        'name' => 'SISTER',
        'server_url' => '  https://sister-api.kemdiktisaintek.go.id/ws.php/1.0  ',
    ])->assertSessionHasNoErrors();
    $account = Account::firstWhere('name', 'SISTER');
    expect($account->server_url)->toBe('https://sister-api.kemdiktisaintek.go.id/ws.php/1.0');

    actingAs($this->admin)->get(route('accounts.index'))
        ->assertInertia(fn (Assert $page) => $page
            ->where('accounts.0.name', 'SISTER')
            ->where('accounts.0.server_url', 'https://sister-api.kemdiktisaintek.go.id/ws.php/1.0'));
    actingAs($this->admin)->get(route('accounts.show', $account))
        ->assertInertia(fn (Assert $page) => $page
            ->where('account.server_url', 'https://sister-api.kemdiktisaintek.go.id/ws.php/1.0'));

    actingAs($this->admin)->put(route('accounts.update', $account), ['name' => 'SISTER', 'server_url' => 'https://sister.test/api'])
        ->assertSessionHasNoErrors();
    expect($account->fresh()->server_url)->toBe('https://sister.test/api');

    actingAs($this->admin)->put(route('accounts.update', $account), ['name' => 'SISTER', 'server_url' => ''])
        ->assertSessionHasNoErrors();
    expect($account->fresh()->server_url)->toBeNull();
});

it('requires the server URL to be an http or https URL', function () {
    foreach (['not a url', 'ftp://sister.test', 'javascript:alert(1)'] as $url) {
        actingAs($this->admin)->post(route('accounts.store'), ['name' => 'SISTER', 'server_url' => $url])
            ->assertSessionHasErrors('server_url');
    }

    actingAs($this->admin)->post(route('accounts.store'), ['name' => 'SISTER', 'server_url' => 'https://'.str_repeat('a', 250).'.id'])
        ->assertSessionHasErrors('server_url');
    expect(Account::where('name', 'SISTER')->exists())->toBeFalse();
});

it('shows the employees holding an account and those who can still be linked', function () {
    $holder = Employee::factory()->create(['name' => 'Ahmad Holder', 'status' => Employee::STATUS_ACTIVE]);
    EmployeeAccount::factory()->create(['account_id' => $this->account->id, 'employee_id' => $holder->id, 'employee_account_id' => 'ahmad']);
    EmployeeAccount::factory()->create(['account_id' => Account::factory()->create()->id, 'employee_id' => $this->employee->id]);

    actingAs($this->admin)
        ->get(route('accounts.show', $this->account))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('accounts/show')
            ->where('account.id', $this->account->id)
            ->where('account.employee_accounts_count', 1)
            ->has('holders.data', 1)
            ->where('holders.data.0.employee_account_id', 'ahmad')
            ->where('holders.data.0.employee.id', $holder->id)
            ->where('employees', fn ($employees) => collect($employees)->pluck('id')->contains($this->employee->id)
                && ! collect($employees)->pluck('id')->contains($holder->id)));
});

it('searches the holders by name, NIP or account ID', function () {
    $ahmad = Employee::factory()->create(['name' => 'Ahmad']);
    $budi = Employee::factory()->create(['name' => 'Budi']);
    EmployeeAccount::factory()->create(['account_id' => $this->account->id, 'employee_id' => $ahmad->id, 'employee_account_id' => 'x-100']);
    EmployeeAccount::factory()->create(['account_id' => $this->account->id, 'employee_id' => $budi->id, 'employee_account_id' => 'y-200']);

    actingAs($this->admin)
        ->get(route('accounts.show', [$this->account, 'search' => 'y-2']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('holders.data', 1)
            ->where('holders.data.0.employee.id', $budi->id));

    actingAs($this->admin)
        ->get(route('accounts.show', [$this->account, 'search' => 'Ahm']))
        ->assertInertia(fn (Assert $page) => $page
            ->has('holders.data', 1)
            ->where('holders.data.0.employee.id', $ahmad->id));
});

it('links an employee to an account', function () {
    actingAs($this->admin)
        ->post(route('accounts.employee-accounts.store', $this->account), [
            'employee_id' => $this->employee->id,
            'employee_account_id' => ' 1987654321 ',
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect($this->employee->accounts()->first())
        ->id->toBe($this->account->id)
        ->pivot->employee_account_id->toBe('1987654321');
});

it('links an employee to an account only once and keeps account IDs unique', function () {
    EmployeeAccount::factory()->create([
        'account_id' => $this->account->id,
        'employee_id' => $this->employee->id,
        'employee_account_id' => 'taken',
    ]);

    actingAs($this->admin)
        ->post(route('accounts.employee-accounts.store', $this->account), [
            'employee_id' => $this->employee->id,
            'employee_account_id' => 'other',
        ])
        ->assertSessionHasErrors('employee_id');

    actingAs($this->admin)
        ->post(route('accounts.employee-accounts.store', $this->account), [
            'employee_id' => Employee::factory()->create()->id,
            'employee_account_id' => 'taken',
        ])
        ->assertSessionHasErrors('employee_account_id');

    // The same ID may be used in another account.
    actingAs($this->admin)
        ->post(route('accounts.employee-accounts.store', Account::factory()->create()), [
            'employee_id' => $this->employee->id,
            'employee_account_id' => 'taken',
        ])
        ->assertSessionHasNoErrors();
});

it('changes the account ID of a link but not its employee', function () {
    $link = EmployeeAccount::factory()->create(['account_id' => $this->account->id, 'employee_account_id' => 'old']);

    actingAs($this->admin)
        ->put(route('accounts.employee-accounts.update', [$this->account, $link]), ['employee_account_id' => 'old'])
        ->assertSessionHasNoErrors();

    actingAs($this->admin)
        ->put(route('accounts.employee-accounts.update', [$this->account, $link]), ['employee_account_id' => 'new'])
        ->assertSessionHasNoErrors();
    expect($link->fresh()->employee_account_id)->toBe('new');

    actingAs($this->admin)
        ->put(route('accounts.employee-accounts.update', [$this->account, $link]), [
            'employee_id' => $this->employee->id,
            'employee_account_id' => 'new',
        ])
        ->assertSessionHasErrors('employee_id');
});

it('unlinks an employee from an account', function () {
    $link = EmployeeAccount::factory()->create(['account_id' => $this->account->id]);

    actingAs($this->admin)
        ->delete(route('accounts.employee-accounts.destroy', [$this->account, $link]))
        ->assertRedirect();

    expect(EmployeeAccount::find($link->id))->toBeNull();
});

it('only changes links through their own account', function () {
    $link = EmployeeAccount::factory()->create();

    actingAs($this->admin)
        ->put(route('accounts.employee-accounts.update', [$this->account, $link]), ['employee_account_id' => 'x'])
        ->assertNotFound();
    actingAs($this->admin)
        ->delete(route('accounts.employee-accounts.destroy', [$this->account, $link]))
        ->assertNotFound();
});

describe('logo', function () {
    beforeEach(function () {
        Storage::fake('public');
    });

    it('stores the uploaded logo with a new account', function () {
        actingAs($this->admin)
            ->post(route('accounts.store'), [
                'name' => 'SISTER',
                'logo' => UploadedFile::fake()->image('sister.png', 64, 64),
            ])
            ->assertSessionHasNoErrors();

        $account = Account::where('name', 'SISTER')->firstOrFail();

        expect($account->logo)->toStartWith(Account::LOGO_DIRECTORY.'/');
        Storage::disk('public')->assertExists($account->logo);

        actingAs($this->admin)
            ->get(route('accounts.index'))
            ->assertInertia(fn (Assert $page) => $page
                ->where('accounts.0.name', 'SISTER')
                ->where('accounts.0.logo_url', Storage::disk('public')->url($account->logo))
                ->missing('accounts.0.logo'));
    });

    it('replaces and removes the logo', function () {
        $old = UploadedFile::fake()->image('old.png')->store(Account::LOGO_DIRECTORY, 'public');
        $this->account->update(['logo' => $old]);

        actingAs($this->admin)
            ->put(route('accounts.update', $this->account), [
                'name' => 'SSO Unand',
                'logo' => UploadedFile::fake()->image('new.png'),
            ])
            ->assertSessionHasNoErrors();

        $new = $this->account->refresh()->logo;
        expect($new)->not->toBe($old);
        Storage::disk('public')->assertMissing($old);
        Storage::disk('public')->assertExists($new);

        actingAs($this->admin)
            ->put(route('accounts.update', $this->account), ['name' => 'SSO Unand', 'remove_logo' => true])
            ->assertSessionHasNoErrors();

        expect($this->account->refresh()->logo)->toBeNull();
        Storage::disk('public')->assertMissing($new);
    });

    it('keeps the logo when renaming without a new one', function () {
        $logo = UploadedFile::fake()->image('logo.png')->store(Account::LOGO_DIRECTORY, 'public');
        $this->account->update(['logo' => $logo]);

        actingAs($this->admin)
            ->put(route('accounts.update', $this->account), ['name' => 'SSO'])
            ->assertSessionHasNoErrors();

        expect($this->account->refresh()->logo)->toBe($logo);
    });

    it('only accepts small images', function () {
        actingAs($this->admin)
            ->post(route('accounts.store'), [
                'name' => 'Bank',
                'logo' => UploadedFile::fake()->create('logo.pdf', 10, 'application/pdf'),
            ])
            ->assertSessionHasErrors('logo');

        actingAs($this->admin)
            ->post(route('accounts.store'), [
                'name' => 'Bank',
                'logo' => UploadedFile::fake()->image('logo.png')->size(2048),
            ])
            ->assertSessionHasErrors('logo');
    });

    it('deletes the logo with the account', function () {
        $logo = UploadedFile::fake()->image('logo.png')->store(Account::LOGO_DIRECTORY, 'public');
        $this->account->update(['logo' => $logo]);

        actingAs($this->admin)->delete(route('accounts.destroy', $this->account));

        Storage::disk('public')->assertMissing($logo);
    });
});

describe('employee page', function () {
    beforeEach(function () {
        Permission::findOrCreate('hr.view', 'web');
        $this->admin->givePermissionTo('hr.view');
        $this->bank = Account::factory()->create(['name' => 'Bank Nagari']);
    });

    it('shows hr.admin the employee accounts and every account to add', function () {
        EmployeeAccount::factory()->create([
            'account_id' => $this->account->id,
            'employee_id' => $this->employee->id,
            'employee_account_id' => 'sso-1',
        ]);

        actingAs($this->admin)
            ->get(route('employees.show', $this->employee))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('employees/show')
                ->has('employeeAccounts', 1)
                ->where('employeeAccounts.0.employee_account_id', 'sso-1')
                ->where('employeeAccounts.0.account.name', 'SSO Unand')
                ->has('employeeAccounts.0.account.logo_url')
                ->has('accounts', 2)
                ->where('accounts.0.name', 'Bank Nagari')
                ->where('can.manageAccounts', true));
    });

    it('hides the accounts from viewers without hr.admin', function () {
        EmployeeAccount::factory()->create(['account_id' => $this->account->id, 'employee_id' => $this->employee->id]);
        $viewer = User::factory()->create();
        $viewer->givePermissionTo('hr.view');

        actingAs($viewer)
            ->get(route('employees.show', $this->employee))
            ->assertInertia(fn (Assert $page) => $page
                ->where('employeeAccounts', null)
                ->where('accounts', null)
                ->where('can.manageAccounts', false));
    });

    it('adds, edits and removes an employee account from the employee page', function () {
        actingAs($this->admin)
            ->from(route('employees.show', $this->employee))
            ->post(route('accounts.employee-accounts.store', $this->bank), [
                'employee_id' => $this->employee->id,
                'employee_account_id' => '1234567890',
            ])
            ->assertRedirect(route('employees.show', $this->employee))
            ->assertSessionHasNoErrors();

        $link = EmployeeAccount::where('employee_id', $this->employee->id)->firstOrFail();

        actingAs($this->admin)
            ->from(route('employees.show', $this->employee))
            ->put(route('accounts.employee-accounts.update', [$this->bank, $link]), ['employee_account_id' => '999'])
            ->assertRedirect(route('employees.show', $this->employee));

        expect($link->refresh()->employee_account_id)->toBe('999');

        actingAs($this->admin)
            ->from(route('employees.show', $this->employee))
            ->delete(route('accounts.employee-accounts.destroy', [$this->bank, $link]))
            ->assertRedirect(route('employees.show', $this->employee));

        expect($this->employee->accounts()->exists())->toBeFalse();
    });
});
