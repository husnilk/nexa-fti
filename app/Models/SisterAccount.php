<?php

namespace App\Models;

use Database\Factories\SisterAccountFactory;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

/**
 * An employee (SDM) as recorded in an outside service, downloaded by
 * SyncSisterAccounts. Rows are keyed by their source and id_sdm.
 */
class SisterAccount extends Model
{
    /** @use HasFactory<SisterAccountFactory> */
    use HasFactory, HasUuids;

    public const SOURCE_SISTER = 'SISTER';

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'source',
        'id_sdm',
        'nama_sdm',
        'nidn',
        'nip',
        'nuptk',
        'nama_status_aktif',
        'nama_status_pegawai',
        'jenis_sdm',
    ];
}
