<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A room may have no responsible employee; its bookings are then approved
     * by anyone with room.approval. Removing the employee clears the field
     * instead of deleting the room.
     */
    public function up(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->dropForeign(['responsible_employee_id']);
        });

        Schema::table('rooms', function (Blueprint $table) {
            $table->uuid('responsible_employee_id')->nullable()->change();
            $table->foreign('responsible_employee_id')->references('id')->on('employees')->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('rooms', function (Blueprint $table) {
            $table->dropForeign(['responsible_employee_id']);
        });

        Schema::table('rooms', function (Blueprint $table) {
            $table->uuid('responsible_employee_id')->nullable(false)->change();
            $table->foreign('responsible_employee_id')->references('id')->on('employees')->cascadeOnDelete();
        });
    }
};
