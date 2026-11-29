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
        Schema::create('employee_education_histories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('employee_id');
            $table->string('degree', 50);
            $table->string('institution');
            $table->string('major')->nullable();
            $table->string('academic_decree')->nullable();
            $table->integer('start_year')->nullable();
            $table->integer('end_year')->nullable();
            $table->decimal('gpa', 4, 2)->nullable();
            $table->string('certificate_file')->nullable();
            $table->string('source', 50)->nullable();
            $table->string('source_id')->nullable();
            $table->timestamps();

            $table->index(['source', 'source_id']);

            $table->foreign('employee_id')->references('id')->on('employees')->onDelete('cascade');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('employee_education_histories');
    }
};
