-- ATLAS France pilot: expand official discovery indexes by education stage.
-- These references are not imported curricula; document-level verification and
-- reuse-rights assessment remain mandatory before any content is published.

INSERT INTO curriculum_sources
  (authority_id, source_url, source_title, source_kind, original_language, reuse_rights_status, verification_status)
SELECT a.id, s.source_url, s.source_title, 'national_curriculum_index', 'fr', 'unknown', 'verified'
FROM (VALUES
  ('education.gouv.fr', 'https://www.education.gouv.fr/programmes-l-ecole-maternelle-4193', 'Programmes à l''école maternelle'),
  ('education.gouv.fr', 'https://www.education.gouv.fr/programmes-et-horaires-l-ecole-elementaire-9011', 'Programmes et horaires à l''école élémentaire'),
  ('education.gouv.fr', 'https://www.education.gouv.fr/programmes-du-lycee-professionnel-9869', 'Programmes du lycée professionnel'),
  ('eduscol.education.gouv.fr', 'https://eduscol.education.gouv.fr/5418/cycle-terminal-de-la-voie-generale', 'Cycle terminal de la voie générale'),
  ('eduscol.education.gouv.fr', 'https://eduscol.education.gouv.fr/5643/cycle-terminal-de-la-voie-technologique', 'Cycle terminal de la voie technologique'),
  ('eduscol.education.gouv.fr', 'https://eduscol.education.gouv.fr/4368/enseigner-au-lycee-generaltechnologique', 'Enseigner au lycée général et technologique')
) AS s(domain, source_url, source_title)
JOIN curriculum_authorities a
  ON a.country_code = 'FR'
 AND a.territory_code = ''
 AND a.official_domain = s.domain
ON CONFLICT (authority_id, source_url) DO UPDATE
SET source_title = EXCLUDED.source_title,
    source_kind = EXCLUDED.source_kind,
    verification_status = 'verified';
