// Environnement DOM pour les tests de composants (happy-dom) ; les tests de règles pures n'en ont pas besoin.
import { GlobalRegistrator } from '@happy-dom/global-registrator'

GlobalRegistrator.register()
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
