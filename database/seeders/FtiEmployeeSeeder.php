<?php

namespace Database\Seeders;

use App\Models\Employee;
use App\Models\EmployeeEducationHistory;
use App\Models\EmployeeFunctionalHistory;
use App\Models\EmployeeRank;
use App\Models\EmployeeRankHistory;
use App\Models\EmployeeType;
use App\Models\EmploymentContract;
use App\Models\EmploymentType;
use App\Models\FunctionalPosition;
use App\Models\Lecturer;
use App\Models\Organization;
use App\Models\OrganizationType;
use App\Models\Role;
use App\Models\Staff;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Seeds the real lecturers and staff of Fakultas Teknologi Informasi from
 * database/seeders/data/fti-employees.json, which was normalized from the
 * "Data Profil DOSEN" and "Data Profil TENDIK" spreadsheets.
 *
 * Safe to run repeatedly: every record is matched on a natural key.
 *
 * @phpstan-type Person array{
 *     type: 'lecturer'|'staff',
 *     emp_number: string|null,
 *     id_card_number: string,
 *     name: string,
 *     birth_place: string,
 *     birth_date: string,
 *     join_date: string,
 *     gender: 'male'|'female',
 *     religion: string,
 *     phone: string|null,
 *     email: string|null,
 *     contract: string,
 *     organization: string,
 *     rank: array{code: string, start_date: string}|null,
 *     functional: array{code: string, start_date: string}|null,
 *     educations: list<array{degree: string, major: string|null, institution: string, end_year: int|null}>
 * }
 */
class FtiEmployeeSeeder extends Seeder
{
    /**
     * Marks the history rows this seeder owns, so reruns update them in place.
     */
    public const SOURCE = 'fti-spreadsheet';

    /**
     * The spreadsheets carry no decree numbers, but the columns are required.
     */
    private const UNKNOWN = '-';

    private const DEFAULT_PASSWORD = 'password';

    private const CONTRACTS = [
        'PNS' => 'Pegawai Negeri Sipil',
        'CPNS' => 'Calon Pegawai Negeri Sipil',
        'PT' => 'Pegawai Tetap',
        'PTT' => 'Pegawai Tidak Tetap',
        'PHL' => 'Pekerja Harian Lepas',
    ];

    private const EMPLOYEE_TYPES = [
        'lecturer' => 'Dosen',
        'staff' => 'Tenaga Kependidikan',
    ];

    private const FUNCTIONAL_POSITIONS = [
        'AA' => ['name' => 'Asisten Ahli', 'level' => 1],
        'L' => ['name' => 'Lektor', 'level' => 2],
        'LK' => ['name' => 'Lektor Kepala', 'level' => 3],
        'GB' => ['name' => 'Guru Besar', 'level' => 4],
    ];

    private const DEPARTMENTS = [
        'FTI-SI' => 'Departemen Sistem Informasi',
        'FTI-TK' => 'Departemen Teknik Komputer',
        'FTI-IF' => 'Departemen Informatika',
    ];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $this->call(EmployeeRankSeeder::class);

        $organizations = $this->seedOrganizations();
        $employmentTypes = $this->seedEmploymentTypes();
        $functionalPositions = $this->seedFunctionalPositions();
        $ranks = EmployeeRank::query()->pluck('id', 'code');
        $userRole = Role::findOrCreate('user', 'web');

        /** @var list<Person> $people */
        $people = json_decode(
            file_get_contents(database_path('seeders/data/fti-employees.json')),
            true,
            flags: JSON_THROW_ON_ERROR,
        );

        DB::transaction(function () use ($people, $organizations, $employmentTypes, $functionalPositions, $ranks, $userRole): void {
            foreach ($people as $person) {
                // One PHL staff member has no NIP and one has no email address.
                $empNumber = $person['emp_number'] ?? $person['id_card_number'];
                $email = $person['email'] ?? $empNumber.'@placeholder.invalid';

                $user = User::query()->firstOrNew(['email' => $email]);
                $user->fill(['name' => $person['name'], 'is_active' => true]);

                if (! $user->exists) {
                    $user->forceFill([
                        'password' => self::DEFAULT_PASSWORD,
                        'email_verified_at' => now(),
                    ]);
                }

                $user->save();
                $user->assignRole($userRole);

                $employee = Employee::query()->updateOrCreate(['id' => $user->id], [
                    'emp_number' => $empNumber,
                    'id_card_number' => $person['id_card_number'],
                    'name' => $person['name'],
                    'birth_place' => $person['birth_place'],
                    'birth_date' => $person['birth_date'],
                    'gender' => $person['gender'],
                    'religion' => $person['religion'],
                    'marital_status' => self::UNKNOWN,
                    'phone' => $person['phone'],
                    'email' => $email,
                    'join_date' => $person['join_date'],
                    'employment_type_id' => $employmentTypes[$person['type'].':'.$person['contract']],
                    'organization_id' => $organizations[$person['organization']],
                    'status' => Employee::STATUS_ACTIVE,
                ]);

                $functionalPosition = $person['functional'] === null
                    ? null
                    : $functionalPositions[$person['functional']['code']];

                if ($person['type'] === 'lecturer') {
                    Lecturer::query()->updateOrCreate(['id' => $employee->id], [
                        'academic_rank' => $functionalPosition?->name,
                        'functional_position_id' => $functionalPosition?->id,
                    ]);
                } else {
                    Staff::query()->firstOrCreate(['id' => $employee->id]);
                }

                if ($person['rank'] !== null) {
                    EmployeeRankHistory::query()->updateOrCreate(
                        ['employee_id' => $employee->id, 'source' => self::SOURCE, 'source_id' => 'rank'],
                        [
                            'employee_rank_id' => $ranks[$person['rank']['code']],
                            'start_date' => $person['rank']['start_date'],
                            'effective_date' => $person['rank']['start_date'],
                            'decree_number' => self::UNKNOWN,
                        ],
                    );
                }

                if ($functionalPosition !== null) {
                    EmployeeFunctionalHistory::query()->updateOrCreate(
                        ['employee_id' => $employee->id, 'source' => self::SOURCE, 'source_id' => 'functional'],
                        [
                            'functional_position_id' => $functionalPosition->id,
                            'start_date' => $person['functional']['start_date'],
                            'decree_number' => self::UNKNOWN,
                        ],
                    );
                }

                foreach ($person['educations'] as $education) {
                    EmployeeEducationHistory::query()->updateOrCreate(
                        ['employee_id' => $employee->id, 'source' => self::SOURCE, 'source_id' => $education['degree']],
                        $education,
                    );
                }
            }
        });
    }

    /**
     * Create the faculty and its departments, keyed by organization code.
     *
     * @return Collection<string, string>
     */
    private function seedOrganizations(): Collection
    {
        $facultyType = OrganizationType::query()->firstOrCreate(['name' => 'Fakultas'], ['level' => 2]);
        $departmentType = OrganizationType::query()->firstOrCreate(['name' => 'Departemen'], ['level' => 3]);

        $faculty = Organization::query()->firstOrCreate(['code' => 'FTI'], [
            'parent_id' => Organization::query()->where('code', 'REKTORAT')->value('id'),
            'organization_type_id' => $facultyType->id,
            'name' => 'Fakultas Teknologi Informasi',
            'is_active' => true,
        ]);

        foreach (self::DEPARTMENTS as $code => $name) {
            Organization::query()->firstOrCreate(['code' => $code], [
                'parent_id' => $faculty->id,
                'organization_type_id' => $departmentType->id,
                'name' => $name,
                'is_active' => true,
            ]);
        }

        return Organization::query()
            ->whereIn('code', ['FTI', ...array_keys(self::DEPARTMENTS)])
            ->pluck('id', 'code');
    }

    /**
     * Create every employee type and contract combination, keyed by "type:contract".
     *
     * @return array<string, string>
     */
    private function seedEmploymentTypes(): array
    {
        $contracts = [];

        foreach (self::CONTRACTS as $code => $description) {
            $contracts[$code] = EmploymentContract::query()->where('name', $code)->first()
                ?? EmploymentContract::query()->create([
                    'id' => (int) EmploymentContract::query()->max('id') + 1,
                    'name' => $code,
                    'description' => $description,
                ]);
        }

        $employmentTypes = [];

        foreach (self::EMPLOYEE_TYPES as $type => $name) {
            $employeeType = EmployeeType::query()->firstOrCreate(['name' => $name]);

            foreach ($contracts as $code => $contract) {
                $employmentTypes[$type.':'.$code] = EmploymentType::query()->firstOrCreate([
                    'employee_type_id' => $employeeType->id,
                    'employment_contract_id' => $contract->id,
                ])->id;
            }
        }

        return $employmentTypes;
    }

    /**
     * Make sure the lecturer functional positions exist, keyed by code.
     *
     * @return array<string, FunctionalPosition>
     */
    private function seedFunctionalPositions(): array
    {
        $positions = [];

        foreach (self::FUNCTIONAL_POSITIONS as $code => $attributes) {
            $positions[$code] = FunctionalPosition::query()->firstOrCreate(['code' => $code], $attributes);
        }

        return $positions;
    }
}
