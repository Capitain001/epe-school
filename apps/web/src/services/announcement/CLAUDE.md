# Announcement (announcement)

Service du modèle `Announcement` (annonces et circulaires à audience ciblée, diffusion tracée via `AnnouncementDelivery`).
- Contrainte SQL `70_communication.sql` : `audience === 'CLASSROOM' ⇔ classroomId !== null`.
- `modules/communication/publishAnnouncement.ts` : résout l'audience à la publication et fige les livraisons en 1 transaction.
