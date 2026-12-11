<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('medicines', function (Blueprint $table) {
            $table->id();
            $table->string('sku_code', 60)->unique();
            $table->string('generic_name', 160);
            $table->string('dosage_form', 60);
            $table->string('strength', 60);
            $table->string('unit', 40);
            $table->string('regulatory_class', 40); // bebas | bebas_terbatas | keras | narkotika_psikotropika
            $table->string('storage_condition', 40); // suhu_ruang | cold_chain_2_8c
            $table->boolean('is_redistributable')->default(true);
            $table->timestampsTz();
        });

        Schema::create('medicine_batches', function (Blueprint $table) {
            $table->id();
            $table->foreignId('facility_id')->constrained('facilities')->cascadeOnDelete();
            $table->foreignId('medicine_id')->constrained('medicines')->cascadeOnDelete();
            $table->string('batch_number', 80);
            $table->date('expiry_date');
            $table->integer('physical_qty')->default(0);
            $table->integer('reserved_qty')->default(0);
            $table->integer('average_daily_usage')->default(1);
            $table->string('input_source', 30)->default('manual'); // manual | ocr_verified | redistribution
            $table->text('packaging_image_url')->nullable();
            $table->timestampsTz();

            $table->index(['facility_id', 'medicine_id']);
        });

        Schema::create('redistribution_requests', function (Blueprint $table) {
            $table->id();
            $table->string('request_code', 40)->unique();
            $table->foreignId('donor_facility_id')->constrained('facilities');
            $table->foreignId('receiver_facility_id')->constrained('facilities');
            $table->foreignId('medicine_id')->constrained('medicines');
            $table->foreignId('batch_id')->constrained('medicine_batches');
            $table->integer('requested_qty');
            $table->integer('approved_qty')->nullable();
            $table->decimal('recommendation_score', 5, 2)->default(0);
            $table->json('score_breakdown')->nullable();
            $table->text('justification_text')->nullable();
            $table->decimal('distance_km', 6, 1)->default(0);
            $table->integer('estimated_minutes')->default(0);
            $table->string('status', 30)->default('requested'); // requested | approved | in_transit | completed | rejected | cancelled
            $table->text('rejection_reason')->nullable();
            $table->text('cancellation_reason')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('cancelled_at')->nullable();
            $table->foreignId('requested_by')->nullable()->constrained('users')->nullOnDelete();
            $table->foreignId('approved_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampsTz();

            $table->index(['donor_facility_id', 'receiver_facility_id'], 'idx_redist_donor_receiver');
            $table->index('status');
        });

        Schema::create('deliveries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('redistribution_id')->constrained('redistribution_requests')->cascadeOnDelete();
            $table->foreignId('courier_id')->nullable()->constrained('users')->nullOnDelete();
            $table->char('handover_token', 6);
            $table->boolean('requires_cold_chain')->default(false);
            $table->timestampTz('picked_up_at')->nullable();
            $table->timestampTz('delivered_at')->nullable();
            $table->text('delivery_notes')->nullable();
            $table->string('status', 30)->default('assigned'); // assigned | in_transit | delivered | cancelled
            $table->timestampsTz();

            $table->index('status');
        });

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('batch_id')->constrained('medicine_batches')->cascadeOnDelete();
            $table->foreignId('facility_id')->constrained('facilities')->cascadeOnDelete();
            $table->string('movement_type', 40); // in_procurement | reserve_lock | reserve_release | transfer_out | transfer_in
            $table->integer('quantity_change');
            $table->integer('balance_after');
            $table->string('reference_type', 60)->nullable();
            $table->string('reference_id', 60)->nullable();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestampTz('created_at')->useCurrent();
        });

        Schema::create('audit_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('actor_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('actor_name', 120);
            $table->string('actor_role', 30);
            $table->string('action', 60);
            $table->string('entity_type', 60);
            $table->string('entity_id', 60);
            $table->json('old_values')->nullable();
            $table->json('new_values')->nullable();
            $table->string('ip_address', 64)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestampTz('created_at')->useCurrent();

            $table->index(['entity_type', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_logs');
        Schema::dropIfExists('stock_movements');
        Schema::dropIfExists('deliveries');
        Schema::dropIfExists('redistribution_requests');
        Schema::dropIfExists('medicine_batches');
        Schema::dropIfExists('medicines');
    }
};
