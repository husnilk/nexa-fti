<?php

namespace App\Actions;

use App\Models\SisterAccount;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Download the employees (SDM) from the SISTER web service into
 * sister_accounts. It fetches GET /referensi/sdm through SisterClient and
 * upserts every employee by id_sdm. Employees missing from the response are
 * kept.
 */
class SyncSisterAccounts
{
    /**
     * The SDM fields copied into sister_accounts.
     *
     * @var list<string>
     */
    public const FIELDS = [
        'id_sdm',
        'nama_sdm',
        'nidn',
        'nip',
        'nuptk',
        'nama_status_aktif',
        'nama_status_pegawai',
        'jenis_sdm',
    ];

    public function __construct(private SisterClient $sister) {}

    /**
     * Whether every credential needed to authorize is set.
     */
    public static function isConfigured(): bool
    {
        return SisterClient::isConfigured();
    }

    /**
     * Run the download.
     *
     * @return array{total: int, created: int, updated: int}
     *
     * @throws RuntimeException with a message that can be shown to the user
     */
    public function handle(): array
    {
        return $this->store($this->fetchEmployees());
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function fetchEmployees(): array
    {
        $employees = $this->sister->get('/referensi/sdm');

        if (! is_array($employees) || ! array_is_list($employees)) {
            throw new RuntimeException(__('SISTER returned an unexpected response for the employee list.'));
        }

        return array_values(array_filter(
            $employees,
            fn (mixed $employee): bool => is_array($employee) && filled($employee['id_sdm'] ?? null),
        ));
    }

    /**
     * Upsert the employees by source and id_sdm.
     *
     * @param  list<array<string, mixed>>  $employees
     * @return array{total: int, created: int, updated: int}
     */
    private function store(array $employees): array
    {
        $now = now();
        $rows = collect($employees)
            ->keyBy(fn (array $employee): string => (string) $employee['id_sdm'])
            ->map(fn (array $employee): array => [
                'id' => (string) Str::uuid7(),
                'source' => SisterAccount::SOURCE_SISTER,
                ...collect(self::FIELDS)->mapWithKeys(fn (string $field): array => [
                    $field => self::value($employee[$field] ?? null),
                ])->all(),
                'nama_sdm' => self::value($employee['nama_sdm'] ?? null) ?? '',
                'created_at' => $now,
                'updated_at' => $now,
            ])
            ->values();

        $existing = SisterAccount::query()
            ->where('source', SisterAccount::SOURCE_SISTER)
            ->pluck('id_sdm')
            ->flip();
        $created = $rows->reject(fn (array $row): bool => $existing->has($row['id_sdm']))->count();

        DB::transaction(function () use ($rows): void {
            foreach ($rows->chunk(500) as $chunk) {
                SisterAccount::query()->upsert(
                    $chunk->values()->all(),
                    uniqueBy: ['source', 'id_sdm'],
                    update: [...array_diff(self::FIELDS, ['id_sdm']), 'updated_at'],
                );
            }
        });

        return [
            'total' => $rows->count(),
            'created' => $created,
            'updated' => $rows->count() - $created,
        ];
    }

    /**
     * Trim a field and turn empty values into null.
     */
    private static function value(mixed $value): ?string
    {
        if (! is_scalar($value)) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }
}
