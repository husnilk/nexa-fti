<?php

namespace Database\Seeders;

use App\Models\LeaveType;
use Illuminate\Database\Seeder;

/**
 * The leave types of Peraturan BKN Nomor 24 Tahun 2017 (Tata Cara Pemberian
 * Cuti PNS). default_quota is the length the regulation grants and max_quota
 * the longest it can reach with carry-over or an extension; both are 0 where
 * the regulation sets no length. rollover_quota is how much of an unused
 * quota may be carried over to the next year (6 working days of annual leave).
 */
class LeaveTypeSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $types = [
            [
                'code' => 'CT',
                'name' => 'Cuti Tahunan',
                'description' => '12 hari kerja per tahun. Sisa cuti dapat digunakan pada tahun berikutnya hingga 18 hari kerja, atau 24 hari kerja bila tidak digunakan 2 tahun atau lebih berturut-turut, termasuk cuti tahun berjalan.',
                'default_quota' => 12,
                'unit_quota' => LeaveType::UNIT_DAYS,
                'max_quota' => 16,
                'rollover_quota' => 6,
                'requires_attachment' => false,
            ],
            [
                'code' => 'CB',
                'name' => 'Cuti Besar',
                'description' => 'Paling lama 3 bulan bagi PNS yang telah bekerja paling singkat 5 tahun secara terus-menerus.',
                'default_quota' => 3,
                'unit_quota' => LeaveType::UNIT_MONTHS,
                'max_quota' => 3,
                'rollover_quota' => 0,
                'requires_attachment' => false,
            ],
            [
                'code' => 'CS',
                'name' => 'Cuti Sakit',
                'description' => 'Paling lama 1 tahun dan dapat ditambah paling lama 6 bulan berdasarkan surat keterangan tim penguji kesehatan. Gugur kandungan paling lama 1,5 bulan. Melampirkan surat keterangan dokter.',
                'default_quota' => 12,
                'unit_quota' => LeaveType::UNIT_MONTHS,
                'max_quota' => 18,
                'rollover_quota' => 0,
                'requires_attachment' => true,
            ],
            [
                'code' => 'CM',
                'name' => 'Cuti Melahirkan',
                'description' => 'Paling lama 3 bulan untuk kelahiran anak pertama sampai dengan anak ketiga.',
                'default_quota' => 3,
                'unit_quota' => LeaveType::UNIT_MONTHS,
                'max_quota' => 3,
                'rollover_quota' => 0,
                'requires_attachment' => false,
            ],
            [
                'code' => 'CAP',
                'name' => 'Cuti Karena Alasan Penting',
                'description' => 'Paling lama 1 bulan, antara lain karena keluarga sakit keras atau meninggal dunia, melangsungkan perkawinan, istri melahirkan, atau musibah. Melampirkan surat keterangan pendukung.',
                'default_quota' => 1,
                'unit_quota' => LeaveType::UNIT_MONTHS,
                'max_quota' => 1,
                'rollover_quota' => 0,
                'requires_attachment' => true,
            ],
            [
                'code' => 'CBR',
                'name' => 'Cuti Bersama',
                'description' => 'Ditetapkan oleh Presiden dan tidak mengurangi hak cuti tahunan; lamanya mengikuti keputusan yang berlaku.',
                'default_quota' => 0,
                'unit_quota' => LeaveType::UNIT_DAYS,
                'max_quota' => 0,
                'rollover_quota' => 0,
                'requires_attachment' => false,
            ],
            [
                'code' => 'CLTN',
                'name' => 'Cuti di Luar Tanggungan Negara',
                'description' => 'Paling lama 3 tahun dan dapat diperpanjang paling lama 1 tahun, bagi PNS yang telah bekerja paling singkat 5 tahun secara terus-menerus, karena alasan pribadi dan mendesak. Melampirkan dokumen pendukung.',
                'default_quota' => 36,
                'unit_quota' => LeaveType::UNIT_MONTHS,
                'max_quota' => 48,
                'rollover_quota' => 0,
                'requires_attachment' => true,
            ],
        ];

        foreach ($types as $type) {
            LeaveType::updateOrCreate(['code' => $type['code']], $type);
        }
    }
}
