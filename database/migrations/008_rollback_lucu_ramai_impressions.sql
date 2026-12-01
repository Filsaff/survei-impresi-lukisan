-- ==============================================================================
-- Rollback Migration 008: Remove 'Lucu' (39) and 'Ramai' (40) back to 38
-- Note: Safe to run when no survey_answer_impressions reference 39 or 40.
-- ==============================================================================

DELETE FROM impressions
WHERE id IN ('impression-39', 'impression-40');
