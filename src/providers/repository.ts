import { XXXPlanetProvider } from './3xPlanet/3XPlanetProvider'
import { AVWikiProvider } from './av-wiki/AVWikiProvider'
import { DmmJaProvider } from './dmm/DmmJaProvider'
import { EroDougazoActressProvider } from './ero-dougazo/EroDougazoActressProvider'
import { FC2Provider } from './fc2/FC2Provider'
import { FD2Provider } from './fd2/FD2Provider'
import { MgstageJaProvider } from './mgstage/MgstageJaProvider'
import { MinnanoAvActressProvider } from './minnano-av/MinnanoAVActressProvider'
import { PaipanConProvider } from './paipancon/PaipanConProvider'
import { ShiroutoWikiProvider } from './shirouto-wiki/ShiroutoWikiProvider'
import { ShiroutonameProvider } from './shiroutoname/ShiroutonameProvider'
import type { Provider } from './Provider'
import type { ActressProvider } from './ActressProvider'

export const fc2Providers: Provider[] = [
  new FD2Provider(),
  new PaipanConProvider(),
  new FC2Provider(),
]

export const providers: Provider[] = [
  new AVWikiProvider(),
  new ShiroutoWikiProvider(),
  new ShiroutonameProvider(),
  new DmmJaProvider(),
  new MgstageJaProvider(),
  new XXXPlanetProvider(),
]

export const actressProviders: ActressProvider[] = [
  new MinnanoAvActressProvider(),
  new EroDougazoActressProvider(),
]
