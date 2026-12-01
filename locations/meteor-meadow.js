export default {
  id: 'island.meteor-meadow', name: 'Метеоритная поляна', center: 240,
  widthScale: 1.68, depthScale: 10 / 7,
  arrival: { x: 0, z: 9, yaw: 0 },
  meteor: { x: 2.4, z: -2.4 },
  quest: {
    title: 'Метеоритная поляна', action: 'Осмотрись на поляне', goal: 'Свободное исследование',
    brief: 'Чуть правее середины поляны из земли выступает светящийся кристалл.',
    tip: 'Зелёная арка у входа возвращает в Сад открытий.',
  },
  trees: [[226,-10,1.1],[250,-11,.95],[255,2,1.05],[228,5,.85]]
    .map(([x,z,scale]) => ({ objectId: 'tree.classic', x, z, scale })),
};
