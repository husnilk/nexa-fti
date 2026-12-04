<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * A request to move an employee from their organization to the requester's.
     * It stays pending until the original organization approves or rejects it.
     */
    public function up(): void
    {
        Schema::create('employee_transfers', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->foreignUuid('original_organization_id')->constrained('organizations')->cascadeOnDelete();
            $table->foreignUuid('destination_organization_id')->constrained('organizations')->cascadeOnDelete();
            $table->date('transfer_date');
            $table->string('decree_number');
            $table->foreignUuid('requested_by')->constrained('users')->cascadeOnDelete();
            $table->timestamp('requested_at');
            $table->foreignUuid('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('approved_at')->nullable();
            $table->foreignUuid('rejected_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('rejected_at')->nullable();
            $table->text('rejected_reason')->nullable();
            // Requesters may withdraw a pending transfer; requested_by tells who cancelled.
            $table->timestamp('cancelled_at')->nullable();
            $table->timestamps();

            $table->index(['original_organization_id', 'approved_at', 'rejected_at'], 'employee_transfers_original_status_index');
            $table->index(['destination_organization_id', 'approved_at', 'rejected_at'], 'employee_transfers_destination_status_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_transfers');
    }
};
