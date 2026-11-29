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
        Schema::create('employee_rank_histories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('employee_id');
            $table->uuid('employee_rank_id');
            $table->date('start_date');
            $table->date('end_date')->nullable();
            $table->date('effective_date')->nullable();
            $table->string('decree_number');
            $table->date('decree_date')->nullable();
            $table->string('decree_file')->nullable();
            $table->text('remarks')->nullable();
            $table->string('source', 50)->nullable();
            $table->string('source_id')->nullable();
            $table->timestamps();

            $table->index(['source', 'source_id']);

            $table->foreign('employee_id')->references('id')->on('employees')->onDelete('cascade');
            $table->foreign('employee_rank_id')->references('id')->on('employee_ranks')->onDelete('restrict');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('employee_rank_histories');
    }
};
