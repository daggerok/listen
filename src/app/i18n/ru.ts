/// <reference lib="esnext" />
import { RU_APP } from './ru-app';
import { RU_PANELS } from './ru-panels';
import { RU_READER } from './ru-reader';

export const RU: Record<string, string> = { ...RU_APP, ...RU_PANELS, ...RU_READER };
