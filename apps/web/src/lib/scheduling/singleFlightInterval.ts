// Tâche périodique sans chevauchement : un tour en cours n'est jamais doublé, une erreur ne tue jamais la boucle.
// Pure (aucune dépendance serveur) : testable avec `node --test`.
export type SingleFlightHandle = { stop: () => void; runNow: () => Promise<void> }

export function startSingleFlightInterval(
  task: () => Promise<void>,
  intervalMs: number,
  onError: (error: unknown) => void = () => {},
): SingleFlightHandle {
  let running = false
  const runNow = async () => {
    if (running) return
    running = true
    try {
      await task()
    } catch (error) {
      onError(error)
    } finally {
      running = false
    }
  }
  const timer = setInterval(() => void runNow(), intervalMs)
  timer.unref() // ne retient jamais l'arrêt du serveur
  return { stop: () => clearInterval(timer), runNow }
}
