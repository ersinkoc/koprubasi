import type { World } from './world';
import { PromptBridge } from './prompt';
import { LocalhostBridge } from './localhost';
import { MvpPlank } from './mvp';
import { TokenTollway } from './token';
import { GradientBridge } from './gradient';
import { PassiveLoop } from './loop';

export const makeWorlds = (): World[] => [new PromptBridge(), new LocalhostBridge(), new MvpPlank(), new TokenTollway(), new GradientBridge(), new PassiveLoop()];
