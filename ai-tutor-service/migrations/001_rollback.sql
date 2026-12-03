-- Reversible rollback for 001_init_ai_tutor.sql
DROP TABLE IF EXISTS feedback_records CASCADE;
DROP TABLE IF EXISTS ai_usage_ledger CASCADE;
DROP TABLE IF EXISTS user_ai_usage_daily CASCADE;
DROP TABLE IF EXISTS evaluation_runs CASCADE;
DROP TABLE IF EXISTS model_versions CASCADE;
DROP TABLE IF EXISTS student_interactions CASCADE;
DROP TABLE IF EXISTS student_concept_mastery CASCADE;
DROP TABLE IF EXISTS student_memory_items CASCADE;
DROP TABLE IF EXISTS student_memory_settings CASCADE;
DROP TABLE IF EXISTS learning_events CASCADE;
DROP TABLE IF EXISTS concept_edges CASCADE;
DROP TABLE IF EXISTS concept_nodes CASCADE;
DROP TABLE IF EXISTS tutor_turns CASCADE;
DROP TABLE IF EXISTS tutor_sessions CASCADE;
DROP TABLE IF EXISTS document_chunks CASCADE;
DROP TABLE IF EXISTS documents CASCADE;
DROP TABLE IF EXISTS rag_system_config CASCADE;
