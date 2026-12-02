<?php

namespace Database\Seeders;

use App\Models\EmploymentContract;
use Illuminate\Database\Seeder;

class EmploymentContractSeeder extends Seeder
{
    /**
     * The faculty's employment contracts, by name, with their descriptions.
     *
     * @var array<string, string>
     */
    public const CONTRACTS = [
        'PNS' => 'Pegawai Negeri Sipil',
        'CPNS' => 'Calon Pegawai Negeri Sipil',
        'PT' => 'Pegawai Tetap',
        'CPT' => 'Calon Pegawai Tetap',
        'PTT' => 'Pegawai Tidak Tetap',
        'PHL' => 'Pekerja Harian Lepas',
    ];

    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        foreach (array_keys(self::CONTRACTS) as $name) {
            self::findOrCreate($name);
        }
    }

    /**
     * The contract with the given name, created with the next free id (the
     * table has no auto-increment) when it does not exist yet.
     */
    public static function findOrCreate(string $name): EmploymentContract
    {
        return EmploymentContract::query()->where('name', $name)->first()
            ?? EmploymentContract::query()->create([
                'id' => (int) EmploymentContract::query()->max('id') + 1,
                'name' => $name,
                'description' => self::CONTRACTS[$name] ?? null,
            ]);
    }
}
