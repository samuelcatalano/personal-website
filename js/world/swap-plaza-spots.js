// Where things stand on the plaza over the SP -> London tunnel, as plain data in the plaza's local frame (x along the road, z across), so city.js (which
// node tests load without three) and scene.js can read them. swap-plaza-detail.js builds the objects at these spots.
export const swapPlazaTreeSpots = () => [[-1.8, 6.1], [1.8, 6.1], [-1.8, -6.1], [1.8, -6.1]];
// Light pools on the plaza (x, z, scale), for lamps.js: the four corner lamps, the telephone box, the newsstand and the coffee cart.
export const swapPlazaLights = () => [[-7, 6.2, .55], [7, 6.2, .55], [-7, -6.2, .55], [7, -6.2, .55], [4.3, 5.4, .3], [-4.4, 5.3, .35], [-4.4, -5.3, .3]];
