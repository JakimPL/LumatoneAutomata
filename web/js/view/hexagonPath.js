// @ts-check

const CORNER_COUNT = 6;

/**
 * Traces a hexagon with rounded corners as the current path.
 * @param {CanvasRenderingContext2D} context
 * @param {number} centerX
 * @param {number} centerY
 * @param {number} circumradius
 * @param {number} rotation Radians; zero places a corner at the top.
 * @param {number} cornerRadius
 * @returns {void}
 */
export function traceRoundedHexagon(context, centerX, centerY, circumradius, rotation, cornerRadius) {
    /** @type {[number, number][]} */
    const corners = [];
    for (let corner = 0; corner < CORNER_COUNT; corner += 1) {
        const angle = rotation - Math.PI / 2 + (corner * Math.PI) / 3;
        corners.push([centerX + circumradius * Math.cos(angle), centerY + circumradius * Math.sin(angle)]);
    }
    const [lastX, lastY] = corners[CORNER_COUNT - 1];
    context.beginPath();
    context.moveTo((lastX + corners[0][0]) / 2, (lastY + corners[0][1]) / 2);
    corners.forEach(([cornerX, cornerY], corner) => {
        const [nextX, nextY] = corners[(corner + 1) % CORNER_COUNT];
        context.arcTo(cornerX, cornerY, (cornerX + nextX) / 2, (cornerY + nextY) / 2, cornerRadius);
    });
    context.closePath();
}
