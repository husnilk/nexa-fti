<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Let an approver postpone a leave (ditangguhkan) or approve it with other
     * dates (perubahan). A changed leave keeps the dates it was requested with.
     */
    public function up(): void
    {
        Schema::table('leave_approvals', function (Blueprint $table): void {
            $table->enum('status', ['pending', 'approved', 'rejected', 'postponed', 'modified'])->default('pending')->change();
        });

        Schema::table('leave_requests', function (Blueprint $table): void {
            $table->enum('status', ['draft', 'pending', 'approved', 'rejected', 'postponed', 'cancelled'])->default('pending')->change();
            $table->date('original_start_date')->nullable()->after('end_date');
            $table->date('original_end_date')->nullable()->after('original_start_date');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('leave_requests', function (Blueprint $table): void {
            $table->dropColumn(['original_start_date', 'original_end_date']);
            $table->enum('status', ['draft', 'pending', 'approved', 'rejected', 'cancelled'])->default('pending')->change();
        });

        Schema::table('leave_approvals', function (Blueprint $table): void {
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending')->change();
        });
    }
};
