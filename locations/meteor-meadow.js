export default {
  id: 'island.meteor-meadow', name: 'Метеоритная поляна', center: 240,
  widthScale: 1.68, depthScale: 10 / 7,
  arrival: { x: 0, z: 10.5, yaw: 0, pitch: -.15 },
  meteor: { x: 2.4, z: -5 },
  camp: { x: -10.5, z: -2.3 },
  quest: {
    title: 'Метеоритная поляна', action: 'Осмотрись на поляне', goal: 'Свободное исследование',
    brief: 'Чуть правее середины поляны из земли выступает тёмный метеорит с фиолетовыми прожилками.',
    tip: 'Арка у входа возвращает в кузницу. За метеоритом слева — проход на Остров трёх арок.',
  },
  trees: [
    {objectId:'tree.field-oak', x:226, z:-10, scale:1, scanGold:15},
    {objectId:'tree.classic', x:250, z:-11, scale:.95},
    {objectId:'tree.classic', x:255, z:2, scale:1.05},
    {objectId:'tree.classic', x:228, z:5, scale:.85},
  ],
};
