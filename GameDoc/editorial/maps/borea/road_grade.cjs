// Planar corridor screening with distances in km and heights in metres.
const {inflateSync} = require('node:zlib');

function terrainSampler(encoded, grid) {
  if (!encoded || encoded.grid.join(',') !== grid.join(',')) {
    throw new Error('Borea road-raster elevations must match the planning grid');
  }
  const bytes = inflateSync(Buffer.from(encoded.heights, 'base64'));
  if (bytes.length !== 2 * grid[0] * grid[1]) throw new Error('Invalid Borea road DEM');
  const elevation=new Int16Array(grid[0]*grid[1]);
  for(let i=0;i<elevation.length;i++) elevation[i]=bytes.readInt16LE(i*2);
  return elevation;
}

function gradeCost(from, to, km) {
  if (from===-32768 || to===-32768) return 1;
  const grade=Math.abs(to-from)/(1000*km);
  return 1+grade/.035+(grade/.10)**2;
}

module.exports={terrainSampler,gradeCost};
