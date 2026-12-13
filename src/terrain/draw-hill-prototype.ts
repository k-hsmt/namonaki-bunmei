import {terrainHash,type HillPrototype,type Point} from './hill-prototype.js';
/** Capture the generated middle contour, so future readers need no prototype. */
export function projectHillMiddle(t:HillPrototype):readonly Point[]{
 const contours:Record<HillPrototype['variant'],readonly Point[]>={
  H01:[[0,80],[37,78],[72,83],[102,93],[147,102],[320,108]],
  H02:[[0,104],[35,91],[65,79],[92,82],[127,102],[177,101],[211,82],[239,78],[268,88],[302,104],[320,105]],
  H03:[[0,79],[32,82],[68,94],[99,104],[219,104],[250,93],[285,81],[320,79]],
  H04:[[0,105],[43,99],[66,81],[106,79],[216,79],[249,84],[274,102],[320,105]],
  H05:[[0,99],[34,88],[59,91],[93,103],[122,90],[150,87],[184,101],[214,98],[252,86],[279,91],[320,103]],
  H06:[[0,106],[72,104],[112,98],[151,91],[193,81],[223,78],[255,87],[283,99],[320,105]],
  H07:[[0,87],[71,85],[128,88],[207,84],[273,86],[320,84]],
  H08:[[0,78],[37,82],[57,92],[79,85],[101,104],[210,104],[235,84],[256,91],[280,79],[320,78]],
 };
 const offset=(terrainHash([t.generatorId,t.seed,'decoration',t.variant])%5)-2;
 return [[0,112],...contours[t.variant].map(([x,y])=>[x,y+offset] as Point),[320,112]];
}
