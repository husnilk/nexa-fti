<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Let a leave request be saved as a draft, and keep the level 2 approver
     * its employee chose: a draft has no approval steps until it is submitted.
     */
    public function up(): void
    {
        Schema::table('leave_requests', function (Blueprint $table): void {
            $table->enum('status', ['draft', 'pending', 'approved', 'rejected', 'cancelled'])->default('pending')->change();
            $table->uuid('level_2_approver_id')->nullable()->after('contact_leave');
            $table->foreign('level_2_approver_id')->references('id')->on('employees')->nullOnDelete();
            $table->timestamp('cancelled_at')->nullable()->after('approved_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('leave_requests', function (Blueprint $table): void {
            $table->dropForeign(['level_2_approver_id']);
            $table->dropColumn(['level_2_approver_id', 'cancelled_at']);
            $table->enum('status', ['pending', 'approved', 'rejected', 'cancelled'])->default('pending')->change();
        });
    }
};
