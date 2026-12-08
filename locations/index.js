import boardField from './board-field.js';
import masterX from './master-x.js?v=3';
import processorLab from './processor-lab.js';
import turtle from './turtle.js';
import dreamers from './dreamers.js';
import threeArches from './three-arches.js';
import dataForge from './data-forge.js?v=7';
import discoveryGarden from './discovery-garden.js?v=4';
import meteorMeadow from './meteor-meadow.js?v=6';
import { catalog } from '../catalog/index.js?v=7';
import { deepFreeze } from '../catalog/registry.js';
import { validateLocations } from './validate.js?v=2';

// Preserve route order; runtime progress is created separately in progression.js.
export const LOCATIONS = deepFreeze([dreamers, turtle, processorLab, dataForge, meteorMeadow, threeArches, discoveryGarden, masterX, boardField]);
validateLocations(LOCATIONS, catalog);
