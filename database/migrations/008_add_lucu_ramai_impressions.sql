-- ==============================================================================
-- Migration 008: Add 'Lucu' and 'Ramai' to Master Impressions (38 -> 40)
-- Additive & non-destructive: existing 1..38 and respondent answers remain intact.
-- ==============================================================================

INSERT INTO impressions (id, name) VALUES
    ('impression-39', 'Lucu'),
    ('impression-40', 'Ramai')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name;
