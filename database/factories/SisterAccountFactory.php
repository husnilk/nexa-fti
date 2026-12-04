<?php

namespace Database\Factories;

use App\Models\SisterAccount;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SisterAccount>
 */
class SisterAccountFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'source' => SisterAccount::SOURCE_SISTER,
            'id_sdm' => fake()->uuid(),
            'nama_sdm' => fake()->name(),
            'nidn' => fake()->optional()->numerify('00########'),
            'nip' => fake()->numerify('19##########0#####'),
            'nuptk' => fake()->optional()->numerify('################'),
            'nama_status_aktif' => 'Aktif',
            'nama_status_pegawai' => fake()->randomElement(['PNS', 'Pegawai Tetap Non PNS', 'PPPK']),
            'jenis_sdm' => fake()->randomElement(['Dosen', 'Tenaga Kependidikan']),
        ];
    }
}
