const CELL = 2;
const cellKey = (x, z) => `${x},${z}`;

/** Spatial index of the seats: finds which ones are close to a point of the stands. */
export class SeatFinder {
  cells = new Map();

  constructor(seats) {
    this.seats = seats;
    seats.forEach((seat, index) => {
      const key = cellKey(Math.floor(seat.x / CELL), Math.floor(seat.z / CELL));
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(index);
    });
  }

  /** Seats closer than `radius`, as [index, distance]. */
  within(point, radius) {
    const found = [];
    const reach = Math.ceil(radius / CELL) + 1;
    const centreX = Math.floor(point.x / CELL);
    const centreZ = Math.floor(point.z / CELL);
    for (let i = -reach; i <= reach; i++) {
      for (let j = -reach; j <= reach; j++) {
        for (const index of this.cells.get(cellKey(centreX + i, centreZ + j)) ?? []) {
          const seat = this.seats[index];
          const distance = Math.hypot(seat.x - point.x, (seat.y - point.y) * 0.8, seat.z - point.z);
          if (distance < radius) found.push([index, distance]);
        }
      }
    }
    return found;
  }

  /** Index of the closest seat, or -1. */
  nearest(point, radius) {
    let best = -1;
    let bestDistance = radius;
    for (const [index, distance] of this.within(point, radius)) {
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    return best;
  }
}
