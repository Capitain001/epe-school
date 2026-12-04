export const UI = {
  FEEDBACK: {
    classroom: {
      error: {
        failed: "L'opération sur la classe a échoué. Réessayez.",
        create: "La classe n'a pas pu être créée. Vérifiez les informations.",
        update: "La modification de la classe a échoué.",
        remove: "La suppression de la classe a échoué.",
      },
      status: {
        create: "Classe créée.",
        update: "Classe mise à jour.",
        remove: "Classe supprimée.",
      },
    },
    student: {
      error: {
        failed: "L'opération sur l'élève a échoué. Réessayez.",
        create: "Le dossier de l'élève n'a pas pu être créé.",
        update: "La modification du dossier de l'élève a échoué.",
        remove: "La suppression du dossier de l'élève a échoué.",
      },
      status: {
        create: "Dossier de l'élève créé.",
        update: "Dossier de l'élève mis à jour.",
        remove: "Dossier de l'élève supprimé.",
      },
    },
  },
} as const;
