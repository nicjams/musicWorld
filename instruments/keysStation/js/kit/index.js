// Instruments that can be added to the station. Each lives in a folder of its own and is only loaded
// when somebody adds it; README.md says what such a folder must hold. wide, deep: its footprint in
// meters; keys: how far the front edge of its keys is from the front of its body.
import { Device } from '../device.js';
export const KIT = {
  rhodes: { name: 'Fender Rhodes', cls: 'Rhodes', wide: 1.15, deep: 0.60 }, hammond: { name: 'Hammond B3 and Leslie', cls: 'Hammond', wide: 2.03, deep: 0.78 }, steinway: { name: 'Steinway grand piano', cls: 'Steinway', wide: 1.56, deep: 2.75 },
  continuum: { name: 'Haken Continuum', cls: 'Continuum', wide: 1.40, deep: 0.35 }, theremin: { name: 'Etherwave Theremin', cls: 'Theremin', wide: 0.95, deep: 0.55 }, harmonium: { name: 'Harmonium', cls: 'Harmonium', wide: 0.65, deep: 0.40 },
  clavinet: { name: 'Hohner Clavinet E7', cls: 'Clavinet', wide: 1.22, deep: 0.43 }, prophet: { name: 'Sequential Prophet-6', cls: 'Prophet', wide: 0.82, deep: 0.33 }, jp8000: { name: 'Roland JP-8000', cls: 'Jp8000', wide: 0.93, deep: 0.35 }, stage3: { name: 'Nord Stage 3', cls: 'Stage3', wide: 1.29, deep: 0.34 },
  xylophone: { name: 'Xylophone', cls: 'Xylophone', wide: 1.40, deep: 0.75 }, marimba: { name: 'Marimba', cls: 'Marimba', wide: 2.60, deep: 1.05 }, vibraphone: { name: 'Vibraphone', cls: 'Vibraphone', wide: 1.45, deep: 0.80 },
};
const got = {};
export const loadKit = (id) => (got[id] ||= (async () => { const [data, dsp, panel, model] = await Promise.all(['data', 'dsp', 'panel', 'model'].map((f) => import(`./${id}/${f}.js`))); return { data, Engine: dsp[KIT[id].cls], panel, model, make: (rack) => (panel.device ? panel.device(rack) : new Device(id, data, data.size || 128, rack)) }; })().catch((e) => { delete got[id]; throw e; }));
