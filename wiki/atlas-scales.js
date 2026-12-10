/* Reference scales for comparable measurements in the planetary atlases. */
'use strict';
globalThis.AtlasScales = (() => {
  const format = new Intl.NumberFormat('ru-RU');
  const rgb = color => [1, 3, 5].map(i => Number.parseInt(color.slice(i, i + 2), 16));

  function continuous(stops, unit) {
    const samples = stops.map(([value, color]) => [value, rgb(color)]);
    return {
      legend: stops.map(([value, color]) => [color, format.format(value) + ' ' + unit]),
      color(value) {
        for (let i = 1; i < samples.length; i++) {
          const [high, to] = samples[i], [low, from] = samples[i - 1];
          if (value <= high) {
            const fraction = Math.max(0, (value - low) / (high - low));
            return [
              from[0] + (to[0] - from[0]) * fraction,
              from[1] + (to[1] - from[1]) * fraction,
              from[2] + (to[2] - from[2]) * fraction,
            ];
          }
        }
        return samples.at(-1)[1];
      }
    };
  }

  const elevation = continuous([
    [0, '#c4dea3'], [250, '#9cc17c'], [750, '#ded29a'], [1500, '#d1b07b'],
    [2500, '#bd8c63'], [4000, '#9d705c'], [6000, '#b4a39c'],
    [8000, '#e1d8d1'], [10000, '#fffdfa'],
  ], 'м');
  const depth = continuous([
    [0, '#d7eff8'], [35, '#a4ded9'], [100, '#78c6d1'], [200, '#54a9ca'],
    [500, '#3f89b6'], [1000, '#2e689f'], [2000, '#244c83'],
    [4000, '#193664'], [6000, '#142851'], [8000, '#0f1c3e'], [12000, '#080d22'],
  ], 'м');
  const temperature = continuous([
    [-60, '#302464'], [-40, '#59478e'], [-20, '#475da0'], [0, '#548abd'],
    [10, '#8bc6d1'], [20, '#e2da9b'], [30, '#e99e5e'], [40, '#d75d46'], [55, '#9f2b37'],
  ], '°C');

  const lowerDensityBounds = [0, .1, 1, 10, 50, 200, 1000];
  const densityColors = ['#e9e9e6', '#fff4bd', '#ffdc88', '#f9aa58', '#ed7a37', '#cb3e2f', '#8d1d39', '#5a102b'];
  const density = {
    legend: densityColors.map((color, i) => {
      if (i === 0) return [color, '0'];
      const low = lowerDensityBounds[i - 1], high = lowerDensityBounds[i];
      const label = high === undefined ? '≥' + format.format(low) :
        (low === 0 ? '>0' : format.format(low)) + '–<' + format.format(high);
      return [color, label];
    }),
    index(value) {
      if (value <= 0) return 0;
      const next = lowerDensityBounds.findIndex(limit => value < limit);
      return next < 0 ? lowerDensityBounds.length : next;
    },
  };
  const reliefLegend = [
    ...depth.legend.slice(1).reverse().map(([color, label]) => [color, '−' + label]),
    ...elevation.legend,
  ];

  return {
    depth, elevation, temperature, density, reliefLegend,
    heightColor: value => value < 0 ? depth.color(-value) : elevation.color(value),
  };
})();
