<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The employees holding each account, with the employee's id in that
     * account. An employee holds an account once and its ids are unique.
     */
    public function up(): void
    {
        Schema::create('employee_account', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('account_id')->constrained('accounts')->cascadeOnDelete();
            $table->foreignUuid('employee_id')->constrained('employees')->cascadeOnDelete();
            $table->string('employee_account_id');
            $table->timestamps();

            $table->unique(['account_id', 'employee_id']);
            $table->unique(['account_id', 'employee_account_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('employee_account');
    }
};
