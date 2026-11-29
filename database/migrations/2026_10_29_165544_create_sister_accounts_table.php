<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The employees (SDM) downloaded from an outside service such as SISTER,
     * one row per employee of each source.
     */
    public function up(): void
    {
        Schema::create('sister_accounts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('source', 20)->default('SISTER');
            $table->string('id_sdm');
            $table->string('nama_sdm');
            $table->string('nidn', 50)->nullable();
            $table->string('nip', 50)->nullable();
            $table->string('nuptk', 50)->nullable();
            $table->string('nama_status_aktif')->nullable();
            $table->string('nama_status_pegawai')->nullable();
            $table->string('jenis_sdm')->nullable();
            $table->timestamps();

            $table->unique(['source', 'id_sdm']);
            $table->index('nip');
            $table->index('nidn');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sister_accounts');
    }
};
