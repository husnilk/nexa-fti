<?php

namespace App\Actions;

use App\Models\Account;
use App\Models\Book;
use App\Models\CommunityService;
use App\Models\CommunityServiceMember;
use App\Models\ConferenceProceeding;
use App\Models\Employee;
use App\Models\EmployeeAccount;
use App\Models\EmployeeCertification;
use App\Models\JournalPublication;
use App\Models\Publication;
use App\Models\PublicationAuthor;
use App\Models\Research;
use App\Models\ResearchMember;
use App\Models\Training;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Throwable;

/**
 * Synchronize an employee's activities from SISTER, using their SISTER id
 * (id_sdm, the employee_account_id of the SISTER account):
 *
 * - GET /diklat into trainings, with the employee as participant;
 * - GET /sertifikasi_profesi into employee_certifications;
 * - GET /penelitian into research and research_members;
 * - GET /pengabdian into community_services and community_service_members;
 * - GET /publikasi, by jenis_publikasi: "Buku referensi" into books, "Jurnal …"
 *   into publications with a journal, "Prosiding …" into publications with a
 *   conference proceeding. Every other kind of publication is left out.
 *
 * The lists carry only a summary, so each training, research, community
 * service and publication is completed from its detail endpoint
 * (GET /{endpoint}/{id}).
 *
 * Every record is saved with source SISTER and source_id the SISTER record id,
 * so a later sync, also of a co-author or fellow member, updates it instead of
 * adding it again. Records entered by hand and records no longer in SISTER are
 * kept. Members and authors are linked when they are employees with a linked
 * SISTER account; other people (students, partners, lecturers not registered
 * here) are left out because members and authors must be users.
 */
class SyncEmployeeActivitiesFromSister
{
    public const SOURCE = SyncEmployeeFromSister::SOURCE;

    public const BOOK_TYPE = 'buku referensi';

    public const JOURNAL_PREFIX = 'jurnal';

    public const PROCEEDING_PREFIX = 'prosiding';

    /**
     * Rows requested per page of a paginated list, and the most pages read.
     */
    private const PER_PAGE = 100;

    private const MAX_PAGES = 50;

    /**
     * SISTER drops a connection now and then, and a sync asks for many
     * details, so each detail is tried a few times before the sync fails.
     */
    private const DETAIL_ATTEMPTS = 3;

    private const RETRY_DELAY_MS = 1000;

    /**
     * A required text column SISTER has no value for.
     */
    private const UNKNOWN = '-';

    public function __construct(private SisterClient $sister) {}

    /**
     * @return array{trainings: int, certifications: int, research: int, community_services: int, books: int, publications: int}
     *
     * @throws RuntimeException
     */
    public function handle(Employee $employee): array
    {
        $idSdm = EmployeeAccount::sisterIds([$employee])[$employee->id] ?? null;

        if (blank($idSdm)) {
            throw new RuntimeException(__('The employee is not linked to the SISTER account. Link them with their id_sdm in Accounts first.'));
        }

        $trainings = $this->details('/diklat', $this->list('/diklat', $idSdm));
        $certifications = $this->list('/sertifikasi_profesi', $idSdm);
        $research = $this->details('/penelitian', $this->pages('/penelitian', $idSdm));
        $communityServices = $this->details('/pengabdian', $this->pages('/pengabdian', $idSdm));
        $publications = $this->details('/publikasi', array_values(array_filter(
            $this->pages('/publikasi', $idSdm),
            fn (array $record): bool => self::publicationKind($record) !== null,
        )));

        $users = $this->usersBySisterId([...$research, ...$communityServices, ...$publications], 'anggota', 'penulis');
        $users[$idSdm] = $employee->id;

        return DB::transaction(fn (): array => [
            'trainings' => $this->syncTrainings($employee, $trainings),
            'certifications' => $this->syncCertifications($employee, $certifications),
            'research' => $this->syncLitabmas(Research::class, ResearchMember::class, 'research_id', $employee, $research, $users),
            'community_services' => $this->syncLitabmas(CommunityService::class, CommunityServiceMember::class, 'community_service_id', $employee, $communityServices, $users),
            'books' => $this->syncBooks($employee, $publications, $users),
            'publications' => $this->syncPublications($employee, $publications, $users),
        ]);
    }

    /**
     * What a SISTER publication is here, from its jenis_publikasi: book,
     * journal or proceeding; null for every kind that is not synchronized.
     *
     * @param  array<string, mixed>  $record
     * @return 'book'|'journal'|'proceeding'|null
     */
    public static function publicationKind(array $record): ?string
    {
        $type = mb_strtolower(preg_replace('/\s+/u', ' ', trim((string) ($record['jenis_publikasi'] ?? ''))));

        return match (true) {
            $type === self::BOOK_TYPE => 'book',
            str_starts_with($type, self::JOURNAL_PREFIX) => 'journal',
            str_starts_with($type, self::PROCEEDING_PREFIX) => 'proceeding',
            default => null,
        };
    }

    /**
     * @param  list<array<string, mixed>>  $records
     */
    private function syncTrainings(Employee $employee, array $records): int
    {
        $saved = 0;

        foreach ($records as $record) {
            $title = self::text($record['nama'] ?? null);
            $startDate = self::date($record['tanggal_mulai'] ?? null) ?? self::yearStart($record['tahun'] ?? null);

            if ($title === null || $startDate === null) {
                continue;
            }

            $training = $this->save(Training::class, [], $record, ['title' => $title, 'start_date' => $startDate], [
                'provider' => self::text($record['penyelenggara'] ?? null) ?? self::UNKNOWN,
                'location' => self::text($record['lokasi'] ?? null),
                'end_date' => self::date($record['tanggal_selesai'] ?? null) ?? $startDate,
                'hours' => is_numeric($record['jumlah_jam'] ?? null) ? (int) $record['jumlah_jam'] : null,
            ]);

            $training->employees()->syncWithoutDetaching([$employee->id]);
            $saved++;
        }

        return $saved;
    }

    /**
     * @param  list<array<string, mixed>>  $records
     */
    private function syncCertifications(Employee $employee, array $records): int
    {
        $saved = 0;

        foreach ($records as $record) {
            $name = implode(' - ', array_filter([
                self::text($record['jenis_sertifikasi'] ?? null),
                self::text($record['bidang_studi'] ?? null),
            ]));
            $issueDate = self::date($record['terhitung_mulai_tanggal'] ?? null)
                ?? self::yearStart($record['tahun_sertifikasi'] ?? null);

            if ($name === '' || $issueDate === null) {
                continue;
            }

            $this->save(EmployeeCertification::class, ['employee_id' => $employee->id], $record, [
                'name' => $name,
                'issue_date' => $issueDate,
            ], [
                'institution' => self::text($record['nama_lembaga_sertifikasi'] ?? null) ?? self::UNKNOWN,
                'certification_number' => self::text($record['nomor_registrasi'] ?? null)
                    ?? self::text($record['sk_sertifikasi'] ?? null),
                'expiry_date' => self::date($record['terhitung_sampai_tanggal'] ?? null),
            ]);
            $saved++;
        }

        return $saved;
    }

    /**
     * Save research or community services (SISTER "litabmas") and their
     * members. A SISTER record covers one year of execution, so it runs from
     * the first to the last day of tahun_pelaksanaan.
     *
     * @param  class-string<Research|CommunityService>  $model
     * @param  class-string<ResearchMember|CommunityServiceMember>  $memberModel
     * @param  list<array<string, mixed>>  $records
     * @param  array<string, string>  $users
     */
    private function syncLitabmas(string $model, string $memberModel, string $foreignKey, Employee $employee, array $records, array $users): int
    {
        $saved = 0;

        foreach ($records as $record) {
            $title = self::text($record['judul'] ?? null);
            $year = is_numeric($record['tahun_pelaksanaan'] ?? null) ? (int) $record['tahun_pelaksanaan'] : null;

            if ($title === null || $year === null) {
                continue;
            }

            $funds = array_filter([
                'DIKTI' => (float) ($record['dana_dikti'] ?? 0),
                'Perguruan Tinggi' => (float) ($record['dana_perguruan_tinggi'] ?? 0),
                'Institusi Lain' => (float) ($record['dana_institusi_lain'] ?? 0),
            ], fn (float $amount): bool => $amount > 0);

            $values = [
                'end_date' => "{$year}-12-31",
                'funding_source' => $funds === [] ? null : implode(', ', array_keys($funds)),
                'status' => match ($year <=> now()->year) {
                    -1 => 'completed',
                    0 => 'ongoing',
                    default => 'proposed',
                },
            ];

            if ($model === Research::class) {
                $values['budget'] = $funds === [] ? null : array_sum($funds);
            } else {
                $values['location'] = self::text($record['lokasi'] ?? null) ?? self::UNKNOWN;
            }

            $activity = $this->save($model, [], $record, ['title' => $title, 'start_date' => "{$year}-01-01"], $values);

            $roles = [$employee->id => null];

            foreach (self::people($record, 'anggota') as $member) {
                $userId = $users[(string) ($member['id_sdm'] ?? '')] ?? null;

                if ($userId !== null) {
                    $roles[$userId] = self::text($member['peran'] ?? null);
                }
            }

            foreach ($roles as $userId => $role) {
                $memberModel::query()->updateOrCreate(
                    [$foreignKey => $activity->getKey(), 'user_id' => $userId],
                    $role === null ? [] : ['role' => $role],
                );
            }

            $saved++;
        }

        return $saved;
    }

    /**
     * @param  list<array<string, mixed>>  $records
     * @param  array<string, string>  $users
     */
    private function syncBooks(Employee $employee, array $records, array $users): int
    {
        $saved = 0;

        foreach ($records as $record) {
            $title = self::text($record['judul'] ?? null);

            if (self::publicationKind($record) !== 'book' || $title === null) {
                continue;
            }

            $date = self::date($record['tanggal'] ?? null);

            $book = $this->save(Book::class, [], $record, ['title' => $title], [
                'type' => self::text($record['jenis_publikasi'] ?? null),
                'publisher' => self::text($record['penerbit'] ?? null),
                'publication_year' => $date === null ? null : (int) substr($date, 0, 4),
                'isbn' => self::text($record['isbn'] ?? null),
            ]);

            $book->authors()->syncWithoutDetaching(array_keys($this->authors($employee, $record, $users)));
            $saved++;
        }

        return $saved;
    }

    /**
     * @param  list<array<string, mixed>>  $records
     * @param  array<string, string>  $users
     */
    private function syncPublications(Employee $employee, array $records, array $users): int
    {
        $saved = 0;

        foreach ($records as $record) {
            $kind = self::publicationKind($record);
            $title = self::text($record['judul'] ?? null);
            $date = self::date($record['tanggal'] ?? null);

            if (! in_array($kind, ['journal', 'proceeding'], true) || $title === null || $date === null) {
                continue;
            }

            $researchId = self::text($record['id_litabmas'] ?? null);

            $publication = $this->save(Publication::class, [], $record, ['title' => $title, 'publication_date' => $date], [
                'doi' => self::doi($record['doi'] ?? null),
                'url' => self::text($record['tautan'] ?? null),
                'research_id' => $researchId === null ? null : Research::query()
                    ->where('source', self::SOURCE)
                    ->where('source_id', $researchId)
                    ->value('id'),
            ]);

            $venue = self::text($record['nama_jurnal'] ?? null);
            $publisher = self::text($record['penerbit'] ?? null);
            $pages = self::text($record['halaman'] ?? null);

            if ($kind === 'journal') {
                JournalPublication::query()->updateOrCreate(['id' => $publication->id], [
                    'journal_name' => $venue ?? self::UNKNOWN,
                    'issn' => self::text($record['issn'] ?? null) ?? self::text($record['e_issn'] ?? null),
                    'publisher' => $publisher,
                    'volume' => self::number($record['volume'] ?? null),
                    'issue' => self::number($record['nomor'] ?? null),
                    'pages' => $pages,
                    'quartile' => is_numeric($record['quartile'] ?? null) && (int) $record['quartile'] > 0
                        ? 'Q'.(int) $record['quartile']
                        : null,
                ]);
            } else {
                ConferenceProceeding::query()->updateOrCreate(['id' => $publication->id], [
                    'conference_name' => $venue ?? $publisher ?? self::UNKNOWN,
                    'conference_date' => $date,
                    'publisher' => $publisher,
                    'isbn' => self::text($record['isbn'] ?? null),
                    'pages' => $pages,
                ]);
            }

            foreach ($this->authors($employee, $record, $users) as $userId => $author) {
                PublicationAuthor::query()->updateOrCreate(
                    ['publication_id' => $publication->id, 'user_id' => $userId],
                    ['author_id' => $userId, ...$author],
                );
            }

            $saved++;
        }

        return $saved;
    }

    /**
     * The authors of a publication who are users here, by user id, always
     * including the synchronized employee.
     *
     * @param  array<string, mixed>  $record
     * @param  array<string, string>  $users
     * @return array<string, array{author_order: int, is_corresponding: bool}>
     */
    private function authors(Employee $employee, array $record, array $users): array
    {
        $authors = [];
        $people = self::people($record, 'penulis');

        foreach ($people as $index => $person) {
            $userId = $users[(string) ($person['id_sdm'] ?? '')] ?? null;

            if ($userId !== null) {
                $authors[$userId] = [
                    'author_order' => is_numeric($person['urutan'] ?? null) ? (int) $person['urutan'] : $index + 1,
                    'is_corresponding' => (bool) ($person['corresponding_author'] ?? false),
                ];
            }
        }

        return $authors + [$employee->id => ['author_order' => count($people) + 1, 'is_corresponding' => false]];
    }

    /**
     * The user ids of the people named in the records, by their SISTER id.
     * An employee's id is also their user's id.
     *
     * @param  list<array<string, mixed>>  $records
     * @return array<string, string>
     */
    private function usersBySisterId(array $records, string ...$keys): array
    {
        $ids = collect($records)
            ->flatMap(fn (array $record): array => array_merge(...array_map(
                fn (string $key): array => self::people($record, $key),
                $keys,
            )))
            ->map(fn (array $person): ?string => self::text($person['id_sdm'] ?? null))
            ->filter()
            ->unique()
            ->values();

        if ($ids->isEmpty()) {
            return [];
        }

        return EmployeeAccount::query()
            ->whereHas('account', fn ($query) => $query->where('name', Account::SISTER))
            ->whereIn('employee_account_id', $ids)
            ->pluck('employee_id', 'employee_account_id')
            ->all();
    }

    /**
     * @param  array<string, mixed>  $record
     * @return list<array<string, mixed>>
     */
    private static function people(array $record, string $key): array
    {
        return is_array($record[$key] ?? null) ? array_values(array_filter($record[$key], 'is_array')) : [];
    }

    /**
     * Update the record saved from the same SISTER record, or create it. The
     * SISTER id identifies it; without one the identifying fields do.
     *
     * @template TModel of Model
     *
     * @param  class-string<TModel>  $model
     * @param  array<string, mixed>  $owner
     * @param  array<string, mixed>  $record
     * @param  array<string, mixed>  $identity
     * @param  array<string, mixed>  $values
     * @return TModel
     */
    private function save(string $model, array $owner, array $record, array $identity, array $values): Model
    {
        $sourceId = self::text($record['id'] ?? null);
        $match = [...$owner, 'source' => self::SOURCE];

        return $model::query()->updateOrCreate(
            $sourceId !== null ? [...$match, 'source_id' => $sourceId] : [...$match, ...$identity],
            [...$identity, ...$values, 'source_id' => $sourceId],
        );
    }

    /**
     * The records of a SISTER list endpoint for the employee; a 404 means none.
     *
     * @param  array<string, mixed>  $query
     * @return list<array<string, mixed>>
     */
    private function list(string $path, string $idSdm, array $query = []): array
    {
        $records = $this->sister->get($path, ['id_sdm' => $idSdm, ...$query], notFoundAsNull: true);

        return is_array($records) ? array_values(array_filter($records, 'is_array')) : [];
    }

    /**
     * Every page of a paginated SISTER list endpoint for the employee.
     *
     * @return list<array<string, mixed>>
     */
    private function pages(string $path, string $idSdm): array
    {
        $records = [];

        for ($page = 1; $page <= self::MAX_PAGES; $page++) {
            $batch = $this->list($path, $idSdm, ['per_page' => self::PER_PAGE, 'page' => $page]);
            $records = [...$records, ...$batch];

            if (count($batch) < self::PER_PAGE) {
                break;
            }
        }

        return $records;
    }

    /**
     * Complete each list record with its detail; a record whose detail is
     * missing keeps what the list gave.
     *
     * @param  list<array<string, mixed>>  $records
     * @return list<array<string, mixed>>
     */
    private function details(string $path, array $records): array
    {
        return array_map(function (array $record) use ($path): array {
            $id = self::text($record['id'] ?? null);

            if ($id === null) {
                return $record;
            }

            $detail = retry(
                self::DETAIL_ATTEMPTS,
                fn (): mixed => $this->sister->get($path.'/'.rawurlencode($id), notFoundAsNull: true),
                self::RETRY_DELAY_MS,
                fn (Throwable $exception): bool => $exception instanceof RuntimeException,
            );

            return is_array($detail) ? [...$record, ...$detail] : $record;
        }, $records);
    }

    /**
     * A volume or issue number; SISTER sends 0 when there is none.
     */
    private static function number(mixed $value): ?string
    {
        $value = self::text($value);

        return $value === null || $value === '0' ? null : $value;
    }

    /**
     * A DOI without the resolver URL SISTER often stores it with.
     */
    private static function doi(mixed $value): ?string
    {
        $value = self::text($value);

        return $value === null ? null : self::text(preg_replace('#^https?://(dx\.)?doi\.org/#i', '', $value));
    }

    private static function yearStart(mixed $year): ?string
    {
        return is_numeric($year) && (int) $year > 0 ? sprintf('%04d-01-01', (int) $year) : null;
    }

    private static function text(mixed $value): ?string
    {
        return SyncEmployeeFromSister::text($value);
    }

    private static function date(mixed $value): ?string
    {
        return SyncEmployeeFromSister::date($value);
    }
}
