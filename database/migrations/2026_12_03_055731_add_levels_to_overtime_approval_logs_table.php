<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Turn the overtime approval log into a two-level approval route: each
     * request gets one row per level when it is submitted, waiting as
     * "pending" until that approver decides. A level the system approves on
     * the approver's behalf is marked automatic.
     */
    public function up(): void
    {
        Schema::table('overtime_approval_logs', function (Blueprint $table): void {
            $table->unsignedTinyInteger('level')->default(1)->after('approver_id');
            $table->boolean('is_automatic')->default(false)->after('status');
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending')->change();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('overtime_approval_logs', function (Blueprint $table): void {
            $table->dropColumn(['level', 'is_automatic']);
            $table->enum('status', ['approved', 'rejected'])->change();
        });
    }
};
