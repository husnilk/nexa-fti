<?php

namespace App\Actions;

use App\Models\Employee;
use App\Models\EmployeeAccount;
use App\Models\EmployeeEducationHistory;
use App\Models\EmployeeFamilyMember;
use App\Models\EmployeeFunctionalHistory;
use App\Models\EmployeePositionHistory;
use App\Models\EmployeeRank;
use App\Models\EmployeeRankHistory;
use App\Models\FunctionalPosition;
use App\Models\Position;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Throwable;

/**
 * Synchronize an employee's histories from SISTER, using their SISTER id
 * (id_sdm, the employee_account_id of the SISTER account):
 *
 * - GET /pendidikan_formal into employee_education_histories;
 * - GET /jabatan_fungsional into employee_functional_histories (lecturers only);
 * - GET /kepangkatan into employee_rank_histories;
 * - GET /tugas_tambahan (additional assignments) into employee_position_histories;
 * - GET /data_pribadi/keluarga/{id_sdm} into the employee's marital status and
 *   spouse in employee_family_members. SISTER keeps only the spouse there, no
 *   children or parents, and gives the spouse no id, so the employee has at most
 *   one SISTER spouse record and a later sync updates it.
 *
 * Every record is saved with source SISTER and source_id the SISTER record id,
 * so a later sync updates it instead of adding it again. Records entered by
 * hand and records no longer in SISTER are kept. A functional position, rank
 * or assignment not found in the reference tables is skipped and reported.
 *
 * An assignment's position is the position whose name matches jenis_tugas,
 * by pattern (LIKE) rather than exactly; see matchingNames().
 */
class SyncEmployeeFromSister
{
    public const SOURCE = 'SISTER';

    /**
     * SISTER status_kawin and the employee marital status each one becomes,
     * using the values of the employee form.
     *
     * @var array<string, string>
     */
    private const MARITAL_STATUSES = [
        'belum kawin' => 'Not Married',
        'kawin' => 'Married',
        'cerai' => 'Divorce',
    ];

    public function __construct(private SisterClient $sister) {}

    /**
     * @return array{education: int, functional_positions: int, ranks: int, positions: int, family: int, skipped: list<string>}
     *
     * @throws RuntimeException
     */
    public function handle(Employee $employee): array
    {
        $idSdm = EmployeeAccount::sisterIds([$employee])[$employee->id] ?? null;

        if (blank($idSdm)) {
            throw new RuntimeException(__('The employee is not linked to the SISTER account. Link them with their id_sdm in Accounts first.'));
        }

        $isLecturer = $employee->lecturer()->exists();

        $education = $this->list('/pendidikan_formal', $idSdm);
        $functionalPositions = $isLecturer ? $this->list('/jabatan_fungsional', $idSdm) : [];
        $ranks = $this->list('/kepangkatan', $idSdm);
        $assignments = $this->list('/tugas_tambahan', $idSdm);
        $family = $this->sister->get('/data_pribadi/keluarga/'.rawurlencode($idSdm), notFoundAsNull: true);

        $skipped = [];

        $counts = DB::transaction(function () use ($employee, $education, $functionalPositions, $ranks, $assignments, $family, &$skipped): array {
            return [
                'education' => $this->syncEducation($employee, $education),
                'functional_positions' => $this->syncFunctionalPositions($employee, $functionalPositions, $skipped),
                'ranks' => $this->syncRanks($employee, $ranks, $skipped),
                'positions' => $this->syncAssignments($employee, $assignments, $skipped),
                'family' => $this->syncFamily($employee, is_array($family) ? $family : []),
            ];
        });

        return [...$counts, 'skipped' => array_values(array_unique($skipped))];
    }

    /**
     * Split a SISTER pangkat_golongan such as "III/b (Penata Muda Tingkat I)"
     * into its code and name; a value without a name gives only the code.
     *
     * @return array{code: string, name: ?string}|null
     */
    public static function parseRank(mixed $value): ?array
    {
        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        if (preg_match('/^(.+?)\s*\((.+)\)$/u', $value, $matches) === 1) {
            return ['code' => trim($matches[1]), 'name' => trim($matches[2])];
        }

        return ['code' => $value, 'name' => null];
    }

    /**
     * @param  list<array<string, mixed>>  $records
     */
    private function syncEducation(Employee $employee, array $records): int
    {
        $saved = 0;

        foreach ($records as $record) {
            $degree = self::text($record['jenjang_pendidikan'] ?? null);
            $institution = self::text($record['nama_perguruan_tinggi'] ?? null);

            if ($degree === null || $institution === null) {
                continue;
            }

            $endYear = is_numeric($record['tahun_lulus'] ?? null) ? (int) $record['tahun_lulus'] : null;

            $this->save(EmployeeEducationHistory::class, ['employee_id' => $employee->id], $record, [
                'degree' => $degree,
                'institution' => $institution,
                'end_year' => $endYear,
            ], [
                'major' => self::text($record['bidang_studi'] ?? null),
                'academic_decree' => self::text($record['gelar_akademik'] ?? null),
            ]);
            $saved++;
        }

        return $saved;
    }

    /**
     * @param  list<array<string, mixed>>  $records
     * @param  list<string>  $skipped
     */
    private function syncFunctionalPositions(Employee $employee, array $records, array &$skipped): int
    {
        $positions = FunctionalPosition::query()->get(['id', 'name'])
            ->keyBy(fn (FunctionalPosition $position): string => self::key($position->name));
        $saved = 0;

        foreach ($records as $record) {
            $name = self::text($record['jabatan_fungsional'] ?? null);
            $startDate = self::date($record['tanggal_mulai'] ?? null);

            if ($name === null || $startDate === null) {
                continue;
            }

            $position = $positions->get(self::key($name));

            if ($position === null) {
                $skipped[] = $name;

                continue;
            }

            $this->save(EmployeeFunctionalHistory::class, ['employee_id' => $employee->id], $record, [
                'functional_position_id' => $position->id,
                'start_date' => $startDate,
            ], [
                'decree_number' => self::text($record['sk'] ?? null) ?? '',
            ]);
            $saved++;
        }

        return $saved;
    }

    /**
     * @param  list<array<string, mixed>>  $records
     * @param  list<string>  $skipped
     */
    private function syncRanks(Employee $employee, array $records, array &$skipped): int
    {
        $ranks = EmployeeRank::query()->get(['id', 'code', 'name']);
        $saved = 0;

        foreach ($records as $record) {
            $value = self::text($record['pangkat_golongan'] ?? null);
            $startDate = self::date($record['tanggal_mulai'] ?? null);

            if ($value === null || $startDate === null) {
                continue;
            }

            $rank = $this->findRank($ranks, self::parseRank($value));

            if ($rank === null) {
                $skipped[] = $value;

                continue;
            }

            $this->save(EmployeeRankHistory::class, ['employee_id' => $employee->id], $record, [
                'employee_rank_id' => $rank->id,
                'start_date' => $startDate,
            ], [
                'decree_number' => self::text($record['sk'] ?? null) ?? '',
            ]);
            $saved++;
        }

        return $saved;
    }

    /**
     * @param  list<array<string, mixed>>  $records
     * @param  list<string>  $skipped
     */
    private function syncAssignments(Employee $employee, array $records, array &$skipped): int
    {
        $saved = 0;

        foreach ($records as $record) {
            $task = self::text($record['jenis_tugas'] ?? null);
            $unit = self::text($record['unit_kerja'] ?? null);
            $startDate = self::date($record['tanggal_mulai_tugas'] ?? null);

            if ($task === null || $startDate === null) {
                continue;
            }

            $position = $this->findPosition($task);

            if ($position === null) {
                $skipped[] = $unit === null ? $task : "{$task} ({$unit})";

                continue;
            }

            $this->save(EmployeePositionHistory::class, ['employee_id' => $employee->id], $record, [
                'position_id' => $position->id,
                'start_date' => $startDate,
            ], [
                'end_date' => self::date($record['tanggal_selesai_tugas'] ?? null),
            ]);
            $saved++;
        }

        return $saved;
    }

    /**
     * Copy the marital status onto the employee and save the spouse, if SISTER
     * names one. The spouse's gender is taken as the opposite of the employee's,
     * since SISTER does not give it. Returns the number of family members saved.
     *
     * @param  array<string, mixed>  $record
     */
    private function syncFamily(Employee $employee, array $record): int
    {
        $maritalStatus = self::MARITAL_STATUSES[self::key(self::text($record['status_kawin'] ?? null))] ?? null;

        if ($maritalStatus !== null) {
            $employee->update(['marital_status' => $maritalStatus]);
        }

        $name = self::text($record['nama_pasangan'] ?? null);

        if ($name === null) {
            return 0;
        }

        $nip = self::text($record['nip_pasangan'] ?? null);

        EmployeeFamilyMember::query()->updateOrCreate(
            ['employee_id' => $employee->id, 'relationship' => 'spouse', 'source' => self::SOURCE],
            [
                'name' => $name,
                'gender' => $employee->gender === 'female' ? 'male' : 'female',
                'occupation' => self::text($record['pekerjaan_pasangan'] ?? null),
                'notes' => $nip === null ? null : __('NIP: :nip', ['nip' => $nip]),
            ],
        );

        return 1;
    }

    /**
     * The position whose name matches jenis_tugas; the closest name wins.
     */
    private function findPosition(string $task): ?Position
    {
        $positions = self::matchingNames(Position::class, $task);

        if ($positions === []) {
            return null;
        }

        asort($positions);

        return Position::find(array_key_first($positions));
    }

    /**
     * The records whose name matches the value by pattern: names containing
     * the value (name LIKE %value%), else names the value contains (e.g. the
     * organization "Departemen Informatika" in "Departemen Informatika FTI").
     * Each id maps to how far its name is from the value, in characters.
     *
     * @param  class-string<Model>  $model
     * @return array<string, int>
     */
    public static function matchingNames(string $model, string $value): array
    {
        $value = preg_replace('/\s+/u', ' ', trim($value));
        $pattern = '%'.addcslashes($value, '\\%_').'%';

        $matches = $model::query()->where('name', 'like', $pattern)->get(['id', 'name']);

        if ($matches->isEmpty()) {
            $matches = $model::query()->get(['id', 'name'])
                ->filter(fn (Model $record): bool => filled($record->name)
                    && str_contains(self::key($value), self::key($record->name)));
        }

        return $matches
            ->mapWithKeys(fn (Model $record): array => [
                (string) $record->getKey() => abs(mb_strlen((string) $record->name) - mb_strlen($value)),
            ])
            ->all();
    }

    /**
     * The rank with the code and name, else the only rank with the code.
     *
     * @param  Collection<int, EmployeeRank>  $ranks
     * @param  array{code: string, name: ?string}|null  $parsed
     */
    private function findRank(Collection $ranks, ?array $parsed): ?EmployeeRank
    {
        if ($parsed === null) {
            return null;
        }

        $withCode = $ranks->filter(fn (EmployeeRank $rank): bool => self::key($rank->code) === self::key($parsed['code']));

        if ($parsed['name'] !== null) {
            $exact = $withCode->first(fn (EmployeeRank $rank): bool => self::key($rank->name) === self::key($parsed['name']));

            if ($exact !== null) {
                return $exact;
            }
        }

        return $withCode->count() === 1 ? $withCode->first() : null;
    }

    /**
     * Update the record saved from the same SISTER record, or create it. The
     * SISTER id identifies it; without one the identifying fields do.
     *
     * @param  class-string<Model>  $model
     * @param  array<string, mixed>  $owner
     * @param  array<string, mixed>  $record
     * @param  array<string, mixed>  $identity
     * @param  array<string, mixed>  $values
     */
    private function save(string $model, array $owner, array $record, array $identity, array $values): void
    {
        $sourceId = self::text($record['id'] ?? null);
        $match = [...$owner, 'source' => self::SOURCE];

        $model::query()->updateOrCreate(
            $sourceId !== null ? [...$match, 'source_id' => $sourceId] : [...$match, ...$identity],
            [...$identity, ...$values, 'source_id' => $sourceId],
        );
    }

    /**
     * The records of a SISTER list endpoint for the employee; a 404 means none.
     *
     * @return list<array<string, mixed>>
     */
    private function list(string $path, string $idSdm): array
    {
        $records = $this->sister->get($path, ['id_sdm' => $idSdm], notFoundAsNull: true);

        return is_array($records) ? array_values(array_filter($records, 'is_array')) : [];
    }

    public static function text(mixed $value): ?string
    {
        $value = is_scalar($value) ? trim((string) $value) : '';

        return $value === '' ? null : $value;
    }

    private static function key(?string $value): string
    {
        return mb_strtolower(preg_replace('/\s+/u', ' ', trim((string) $value)));
    }

    public static function date(mixed $value): ?string
    {
        $value = self::text($value);

        if ($value === null) {
            return null;
        }

        try {
            return CarbonImmutable::parse($value)->toDateString();
        } catch (Throwable) {
            return null;
        }
    }
}
