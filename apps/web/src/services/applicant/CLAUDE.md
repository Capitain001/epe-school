# Applicant (applicant)

Service du modèle `Applicant` (dossiers de candidature avant admission) — norme : `skills/service-module-pattern/SKILL.md`.

## Règles propres au service
- Contrainte SQL (`35_admission.sql`) : `studentId IS NULL OR status = 'ADMITTED'`.
- Transitions (`policy.ts`) : seuls `APPLIED` et `WAITLISTED` peuvent être admis, refusés ou retirés ; un candidat `ADMITTED` ne revient jamais en arrière.
- L'admission (`modules/admission/admitApplicant.ts`) crée en UNE transaction `User` + `Student` (matricule) + `Enrollment` (effectif max vérifié) + `StudentFee` (tarifs applicables) + lien `Applicant.studentId`.
- Droits : `APPLICANT` (`READ` / `CREATE` / `UPDATE` / `APPROVE`).
- Les informations (`updateApplicantAction`) ne se modifient que pour une candidature `APPLIED` ou `WAITLISTED` ; l’année scolaire n’est pas modifiable.
