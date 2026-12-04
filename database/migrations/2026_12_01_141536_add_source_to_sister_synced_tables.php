<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The tables whose records can come from an external system such as SISTER.
     *
     * @var list<string>
     */
    private const TABLES = [
        'trainings',
        'employee_certifications',
        'research',
        'community_services',
        'books',
        'publications',
    ];

    /**
     * Run the migrations.
     */
    public function up(): void
    {
        foreach (self::TABLES as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->string('source', 50)->nullable();
                $table->string('source_id')->nullable();
                $table->index(['source', 'source_id']);
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        foreach (self::TABLES as $name) {
            Schema::table($name, function (Blueprint $table): void {
                $table->dropIndex(['source', 'source_id']);
                $table->dropColumn(['source', 'source_id']);
            });
        }
    }
};
