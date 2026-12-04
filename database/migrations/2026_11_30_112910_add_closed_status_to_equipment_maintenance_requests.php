<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Let a maintenance request be closed once its reporter verifies the fix.
     */
    public function up(): void
    {
        Schema::disableForeignKeyConstraints();

        Schema::table('equipment_maintenance_requests', function (Blueprint $table) {
            $table->enum('status', ['open', 'in_progress', 'resolved', 'closed', 'rejected'])->change();
        });

        Schema::enableForeignKeyConstraints();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('equipment_maintenance_requests')->where('status', 'closed')->update(['status' => 'resolved']);

        Schema::disableForeignKeyConstraints();

        Schema::table('equipment_maintenance_requests', function (Blueprint $table) {
            $table->enum('status', ['open', 'in_progress', 'resolved', 'rejected'])->change();
        });

        Schema::enableForeignKeyConstraints();
    }
};
