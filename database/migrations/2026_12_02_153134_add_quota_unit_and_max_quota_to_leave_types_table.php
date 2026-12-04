<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('leave_types', function (Blueprint $table): void {
            $table->enum('unit_quota', ['DAYS', 'MONTHS'])->default('DAYS')->after('default_quota');
            $table->unsignedInteger('max_quota')->default(0)->after('unit_quota');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('leave_types', function (Blueprint $table): void {
            $table->dropColumn(['unit_quota', 'max_quota']);
        });
    }
};
